"""Repeatable functional tests on a temporary database; never write into the user's DB."""
import json
import sqlite3
import subprocess
import tempfile
import threading
import urllib.request
import urllib.error
from datetime import datetime, timedelta, timezone
from pathlib import Path
from database import ROOT, connect, init_db, quote
from server import make_server

def expect_error(base,route,data):
    try: request(base,route,data)
    except urllib.error.HTTPError as error:
        assert error.code==400,(error.code,error.read())
    else: raise AssertionError('Expected validation to reject request')

def request(base,path,payload=None):
    data=None if payload is None else json.dumps(payload).encode()
    req=urllib.request.Request(base+path,data=data,headers={'Content-Type':'application/json'} if data else {})
    with urllib.request.urlopen(req,timeout=5) as response:
        return response.status,json.load(response)

if __name__=='__main__':
  with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    path=Path(tmp)/'test.sqlite3';init_db(path)
    db=connect(path)
    assert db.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
    assert not db.execute('PRAGMA foreign_key_check').fetchall()
    assert db.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='table'").fetchone()[0]==15
    assert db.execute("SELECT closes_min FROM branch_hours WHERE branch_id='adalet' AND weekday=0").fetchone()[0]==23*60
    assert db.execute("SELECT closes_min FROM branch_hours WHERE branch_id='gorkogo' AND weekday=0").fetchone()[0]==22*60
    counts={t:db.execute(f'SELECT COUNT(*) FROM {t}').fetchone()[0] for t in
      ('branches','branch_hours','categories','products','menu_entries','variants','modifier_groups','modifier_options','group_options')}
    assert counts=={'branches':5,'branch_hours':35,'categories':20,'products':176,'menu_entries':347,'variants':125,'modifier_groups':602,'modifier_options':287,'group_options':3969}
    print('PASS 1: physical model, source import, integrity_check and foreign_key_check')
    print('Rows:',json.dumps(counts))
    js="""
import fs from 'node:fs'; import {normalize,priceOf} from './dist/core.js';
const a=JSON.parse(fs.readFileSync('dist/data/adalet.json')),c=JSON.parse(fs.readFileSync('dist/data/common.json'));
const out=[]; for(const b of ['adalet','gorkogo','october','ak-kaya','bakhchisaray']){
 for(const p of (b==='adalet'?a.items:[...c.items,...(c.kitchens[b]||[])])){
 for(let v=0;v<(p.variants?.length||1);v++){
  const selections=normalize(p,{},a.options);out.push({b,id:p.id,variant:v,qty:1,selections,expected:Math.round(priceOf(p,selections,a.options,v)*100)});
 }}
}console.log(JSON.stringify(out));
"""
    received=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=ROOT,text=True))
    for line in received:
        actual=quote(db,line['b'],line)['unit_price_kop']
        assert actual==line['expected'],(line,actual)
    print(f'PASS 2: server pricing equals client core.js for {len(received)} default variant/branch combinations')
    try:
        db.execute("INSERT INTO menu_entries VALUES('missing','missing',100,1)")
    except sqlite3.IntegrityError: db.rollback()
    else: raise AssertionError('FK failed')
    print('PASS 3: invalid foreign key rejected')
    server=make_server(0,path);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    base=f'http://127.0.0.1:{server.server_port}'
    try:
        assert request(base,'/api/health')[1]['database']=='sqlite'
        menu=request(base,'/api/menu?branch=adalet')[1];assert len(menu)==58
        item=next(r for r in received if r['b']=='adalet' and r['id']==menu[0]['product_id'])
        q=quote(db,'adalet',{**item,'qty':2})
        data={'venue':'adalet','name':'Тестовый клиент','phone':'+7 000 000-00-00',
            'method':'takeaway','comment':'Учебный заказ','preparation':{'mode':'scheduled','scheduledAt':(datetime.now(timezone(timedelta(hours=3)))+timedelta(days=1)).replace(hour=9,minute=0,second=0,microsecond=0).isoformat()},
            'consents':{'offer':True,'personalData':True},
            'lines':[{'id':item['id'],'qty':2,'variant':item['variant'],'selections':item['selections']}],
            'total':q['unit_price_kop']*2/100}
        code, saved=request(base,'/api/orders',data);assert code==201
        key=saved['id'];assert saved['total']==data['total']
        assert request(base,'/api/queue?branch=adalet')[1][0]['public_code']==key
        order=db.execute('SELECT * FROM v_order_total_check').fetchone()
        assert order['stored_total_kop']==order['calculated_total_kop']
        assert db.execute('SELECT COUNT(*) FROM order_items').fetchone()[0]==1
        assert db.execute('SELECT COUNT(*) FROM order_item_options').fetchone()[0]==len(q['options'])
        assert db.execute("SELECT COUNT(*) FROM payments WHERE status='succeeded' AND provider='local_demo'").fetchone()[0]==1
        print('PASS 4: HTTP checkout, stored order/items/options, synthetic payment, total and barista queue')
        for bad in [{**data,'total':0},{**data,'consents':{'offer':True}},{**data,'lines':[{'id':'missing','qty':1}]},
                    {**data,'lines':[{'id':item['id'],'qty':0}]},{**data,'lines':[data['lines'][0],{'id':'missing','qty':1}]},
                    {**data,'preparation':{'mode':'scheduled','scheduledAt':(datetime.now(timezone(timedelta(hours=3)))+timedelta(days=1)).replace(hour=3,minute=0,second=0,microsecond=0).isoformat()}}]:
            expect_error(base,'/api/orders',bad)
        assert db.execute('SELECT COUNT(*) FROM orders').fetchone()[0]==1
        assert db.execute('SELECT COUNT(*) FROM order_items').fetchone()[0]==1
        assert db.execute('SELECT COUNT(*) FROM payments').fetchone()[0]==1
        print('PASS 5: incorrect total, consent, product, quantity, second line and closed hours rejected; no partial writes')
        expect_error(base,'/api/status',{'id':key,'status':'completed'})
        for status in ('preparing','ready','completed'):
            assert request(base,'/api/status',{'id':key,'status':status})[1]['status']==status
        assert [x[0] for x in db.execute('SELECT status FROM order_status_history ORDER BY id')]==['new','preparing','ready','completed']
        assert request(base,'/api/queue?branch=adalet')[1]==[]
        print('PASS 6: status transition guard, history and queue lifecycle')
        # An unpaid test row must never enter the queue; status guard blocks preparing.
        stamp='2026-01-01T10:00:00+00:00'
        with db:
            db.execute("""INSERT INTO orders(public_code,branch_id,customer_name,phone,method,pickup_mode,
              offer_accepted,personal_consent,consent_revision,consent_at,created_at,total_kop)
              VALUES('UNPAID','adalet','Тест','+7 000 000-00-00','takeaway','asap',1,1,'test',?,?,100)""",(stamp,stamp))
        assert request(base,'/api/queue?branch=adalet')[1]==[]
        expect_error(base,'/api/status',{'id':'UNPAID','status':'preparing'})
        try:
            db.execute("INSERT INTO users(display_name,role) VALUES('Bad','barista')")
        except sqlite3.IntegrityError: db.rollback()
        else: raise AssertionError('Role constraint failed')
        print('PASS 7: unpaid order excluded, status blocked, barista branch constraint')
    finally:
        server.shutdown();server.server_close();thread.join();db.close()
  print('SUCCESS: all 7 checks passed.')
