"""Generate a separate demonstration database with one synthetic order."""
from database import ROOT, connect, init_db, quote, create_order, change_status
from pathlib import Path
import argparse
from datetime import datetime, timedelta, timezone

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--path',type=Path,default=ROOT/'db'/'coffee_east_demo.sqlite3')
    args=parser.parse_args()
    init_db(args.path)
    db=connect(args.path)
    products=[db.execute('''SELECT product_id FROM v_branch_menu WHERE branch_id='gorkogo' AND name=?''',(n,)).fetchone()[0]
              for n in ('Капучино','Мини-кюнефе с мороженым')]
    lines=[{'id':products[0],'qty':2,'variant':0,'selections':{}},{'id':products[1],'qty':1,'variant':0,'selections':{}}]
    amounts=[quote(db,'gorkogo',line) for line in lines]
    data={'venue':'gorkogo','name':'Тестовый клиент','phone':'+7 000 000-00-00',
          'method':'takeaway','comment':'Учебный заказ (синтетические данные)',
          'preparation':{'mode':'scheduled','scheduledAt':(datetime.now(timezone(timedelta(hours=3)))+timedelta(days=1)).replace(hour=9,minute=0,second=0,microsecond=0).isoformat()},'consents':{'offer':True,'personalData':True},
          'lines':lines,'total':sum(a['unit_price_kop']*a['quantity'] for a in amounts)/100}
    with db:
        db.executemany('INSERT INTO users(display_name,email,role,branch_id) VALUES(?,?,?,?)',[
          ('Учебный клиент','customer@example.invalid','customer',None),
          ('Учебный бариста','barista@example.invalid','barista','gorkogo'),
          ('Учебный администратор','admin@example.invalid','admin',None)])
    saved=create_order(db,data,customer_id=db.execute("SELECT id FROM users WHERE role='customer'").fetchone()[0])
    change_status(db,saved['id'],'preparing')
    change_status(db,saved['id'],'ready')
    print('DEMO:', saved)
    print('Order lines:')
    for r in db.execute('SELECT product_name,quantity,unit_price_kop,quantity*unit_price_kop AS amount_kop FROM order_items'):
        print(tuple(r))
    print('Total check:',tuple(db.execute('SELECT stored_total_kop,calculated_total_kop FROM v_order_total_check').fetchone()))
    print('Payment:',tuple(db.execute('SELECT provider,status,amount_kop FROM payments').fetchone()))
    print('History:',[r[0] for r in db.execute('SELECT status FROM order_status_history ORDER BY id')])
    print('Integrity:',db.execute('PRAGMA integrity_check').fetchone()[0])
    db.close()
