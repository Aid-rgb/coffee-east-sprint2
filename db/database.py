"""SQLite storage and transactional order service for the Coffee East laboratory."""
import json
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB = ROOT / 'db' / 'coffee_east.sqlite3'
BRANCHES = [
    ('adalet','Адалет, 4','Симферополь'),
    ('gorkogo','Горького, 6','Симферополь'),
    ('october','60 лет Октября, 24 б','Симферополь'),
    ('ak-kaya','Акъ-Къая, 2А','Симферополь'),
    ('bakhchisaray','Фрунзе, 39','Бахчисарай'),
]

def connect(path=DB):
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys=ON')
    return conn

def kop(value):
    return int(Decimal(str(value or 0)) * 100)

def label(value):
    return value.get('ru') or value.get('en') or '' if isinstance(value, dict) else str(value or '')

def init_db(path=DB):
    """Create a new database from the original project's catalog; never overwrite existing orders."""
    path = Path(path)
    if path.exists():
        raise FileExistsError(f'База уже существует: {path}')
    catalog = json.loads((ROOT/'dist/data/adalet.json').read_text())
    common = json.loads((ROOT/'dist/data/common.json').read_text())
    conn = connect(path)
    try:
        conn.executescript((ROOT/'db/schema.sql').read_text())
        with conn:
            conn.executemany('INSERT INTO branches VALUES(?,?,?)', BRANCHES)
            conn.executemany('INSERT INTO branch_hours VALUES(?,?,?,?)',
                             [(bid,day,8*60,(23*60 if bid in ('adalet','ak-kaya') else 22*60))
                              for bid,_,_ in BRANCHES for day in range(7)])
            for option_id,o in catalog['options'].items():
                conn.execute('INSERT INTO modifier_options VALUES(?,?,?)',
                             (option_id,label(o.get('label')) or option_id,kop(o.get('priceDelta'))))
            all_products = catalog['items'] + common['items'] + [p for v in common['kitchens'].values() for p in v]
            for p in all_products:
                conn.execute('INSERT OR IGNORE INTO categories(name) VALUES(?)',(p['category'],))
                cat = conn.execute('SELECT id FROM categories WHERE name=?',(p['category'],)).fetchone()[0]
                conn.execute('INSERT INTO products VALUES(?,?,?,?,?,?,?)',
                    (p['id'],cat,p['name'],p.get('description',''),p.get('image'),p.get('source'),
                     json.dumps(p.get('allergens',[]),ensure_ascii=False)))
                for n,v in enumerate(p.get('variants',[])):
                    conn.execute('INSERT INTO variants VALUES(?,?,?,?)',(p['id'],n,v['label'],kop(v['price'])))
                for n,g in enumerate(p.get('packedCustomizerSchema',{}).get('groups',[])):
                    conn.execute('INSERT INTO modifier_groups VALUES(?,?,?,?,?,?,?,?,?)',
                        (p['id'],g['slug'],label(g['label']),n,g['pricingMode'],
                         g.get('minSelections',int(g.get('required',False))),g.get('maxSelections',1),
                         json.dumps(g['visibleWhen'],ensure_ascii=False) if g.get('visibleWhen') else None,
                         g.get('defaultOptionId')))
                    for i,opt in enumerate(g['optionRefs']):
                        conn.execute('INSERT INTO group_options VALUES(?,?,?,?,?)',
                            (p['id'],g['slug'],opt,i,int(opt not in g.get('disabledPoolOptionIds',[]))))
            for bid,_,_ in BRANCHES:
                menu = catalog['items'] if bid=='adalet' else common['items']+common['kitchens'].get(bid,[])
                conn.executemany('INSERT INTO menu_entries VALUES(?,?,?,?)',
                    [(bid,p['id'],kop(p['price']),int(p['available'])) for p in menu])
            assert not conn.execute('PRAGMA foreign_key_check').fetchall()
    except Exception:
        conn.close()
        path.unlink(missing_ok=True)
        raise
    else:
        conn.close()

def quote(conn, branch, line):
    """Normalize required/default selections and reproduce the original core.js pricing rules."""
    product_id=line['id']
    product=conn.execute('''SELECT p.name,m.base_price_kop,m.available FROM menu_entries m
                            JOIN products p ON p.id=m.product_id WHERE m.branch_id=? AND p.id=?''',
                         (branch,product_id)).fetchone()
    if not product or not product['available']: raise ValueError('Позиция недоступна в выбранной кофейне')
    qty=line.get('qty')
    if type(qty) is not int or not 1<=qty<=20: raise ValueError('Количество должно быть от 1 до 20')
    vi=line.get('variant',0)
    if type(vi) is not int: raise ValueError('Некорректный вариант')
    variants=conn.execute('SELECT * FROM variants WHERE product_id=? ORDER BY variant_index',(product_id,)).fetchall()
    if variants and not 0<=vi<len(variants): raise ValueError('Некорректный вариант')
    if not variants and vi!=0: raise ValueError('Некорректный вариант')
    variant=variants[vi] if variants else None
    base=variant['price_kop'] if variant else product['base_price_kop']
    selections=line.get('selections',{})
    if not isinstance(selections,dict): raise ValueError('Некорректные модификаторы')
    groups=conn.execute('SELECT * FROM modifier_groups WHERE product_id=? ORDER BY position',(product_id,)).fetchall()
    if set(selections)-{g['slug'] for g in groups}: raise ValueError('Неизвестная группа модификаторов')
    result={}; snapshots=[]; absolute=None; delta=0
    for g in groups:
        slug=g['slug']; condition=json.loads(g['visible_when_json']) if g['visible_when_json'] else None
        active=not condition or any(x in (result.get(condition['groupSlug'], selections.get(condition['groupSlug'],[]))) for x in condition['optIn'])
        if not active:
            if selections.get(slug): raise ValueError('Недоступная группа модификаторов')
            continue
        opts=conn.execute('''SELECT o.* FROM group_options go JOIN modifier_options o ON go.option_id=o.id
                              WHERE go.product_id=? AND go.group_slug=? AND go.enabled=1 ORDER BY go.position''',
                          (product_id,slug)).fetchall()
        allowed={o['id']:o for o in opts}; chosen=selections.get(slug,[])
        if not isinstance(chosen,list) or any(not isinstance(x,str) or x not in allowed for x in chosen) or len(chosen)!=len(set(chosen)):
            raise ValueError('Недопустимый модификатор')
        chosen=list(chosen)
        if not chosen and g['default_option_id'] in allowed: chosen=[g['default_option_id']]
        if len(chosen)<g['min_count']:
            chosen=(chosen+[x for x in allowed if x not in chosen])[:g['min_count']]
        if not g['min_count']<=len(chosen)<=g['max_count']: raise ValueError('Превышено число модификаторов')
        result[slug]=chosen
        for opt in chosen:
            o=allowed[opt]; mode=g['pricing_mode']; value=o['price_kop']
            if mode=='absolute': absolute=value
            elif mode=='delta': delta+=value
            snapshots.append((slug,opt,o['label'],value,mode))
    unit=(absolute if absolute is not None else base)+delta
    if unit<0: raise ValueError('Некорректная цена')
    note=line.get('note','')
    if not isinstance(note,str) or len(note)>200: raise ValueError('Некорректное пожелание')
    return dict(product_id=product_id,product_name=product['name'],variant_index=vi if variant else None,
                variant_label=variant['label'] if variant else '',quantity=qty,base_price_kop=base,
                unit_price_kop=unit,note=note,options=snapshots)

def create_order(conn, payload, customer_id=None):
    """One transaction: validate, compute prices, persist order/lines/options/status."""
    branch=payload['venue']; name=payload['name'].strip(); phone=payload['phone']; comment=payload.get('comment','')
    if not 1<=len(name)<=50 or not 10<=len(phone)<=20 or sum(c.isdigit() for c in phone)<10 or len(comment)>300:
        raise ValueError('Проверьте имя, телефон и комментарий')
    if payload.get('method') not in ('takeaway','inCafe'): raise ValueError('Выберите способ получения')
    consents=payload.get('consents',{})
    if consents.get('offer') is not True or consents.get('personalData') is not True: raise ValueError('Требуются два согласия')
    prep=payload.get('preparation',{}); mode=prep.get('mode'); scheduled=None
    now=datetime.now(timezone.utc); local_now=now.astimezone(timezone(timedelta(hours=3)))
    if mode=='scheduled':
        scheduled=prep.get('scheduledAt'); dt=datetime.fromisoformat(scheduled)
        if dt.tzinfo is None: raise ValueError('Нужно время с часовым поясом')
        local=dt.astimezone(timezone(timedelta(hours=3)))
        if dt<=now or local.date() not in (local_now.date(),local_now.date()+timedelta(days=1)) or local.minute%15 or local.second or local.microsecond:
            raise ValueError('Некорректное время получения')
    elif mode=='asap': local=local_now
    else: raise ValueError('Некорректный способ подготовки')
    lines=payload.get('lines',[])
    if not isinstance(lines,list) or not 1<=len(lines)<=100: raise ValueError('Корзина пуста или слишком велика')
    stamp=now.isoformat()
    # Begin IMMEDIATE before reading prices: no competing writer may change catalog mid-order.
    conn.execute('BEGIN IMMEDIATE')
    try:
        if not conn.execute('SELECT 1 FROM branches WHERE id=?',(branch,)).fetchone(): raise ValueError('Неизвестная кофейня')
        hours=conn.execute('SELECT opens_min,closes_min FROM branch_hours WHERE branch_id=? AND weekday=?',
                           (branch,local.weekday())).fetchone()
        minute=local.hour*60+local.minute
        if not hours or not hours['opens_min']<=minute<=hours['closes_min']:
            raise ValueError('Кофейня закрыта в выбранное время')
        quotes=[quote(conn,branch,line) for line in lines]
        total=sum(q['quantity']*q['unit_price_kop'] for q in quotes)
        if 'total' in payload and kop(payload['total'])!=total: raise ValueError('Цена изменилась: обновите меню')
        code='DEMO-'+uuid.uuid4().hex[:12].upper()
        oid=conn.execute('''INSERT INTO orders(public_code,branch_id,customer_id,customer_name,phone,method,pickup_mode,scheduled_at,comment,
            offer_accepted,personal_consent,consent_revision,consent_at,created_at,total_kop)
            VALUES(?,?,?,?,?,?,?,?,?,1,1,?,?,?,?)''',
            (code,branch,customer_id,name,phone,payload['method'],mode,scheduled,comment,'24.06.2026',stamp,stamp,total)).lastrowid
        for q in quotes:
            iid=conn.execute('''INSERT INTO order_items(order_id,branch_id,product_id,variant_index,product_name,variant_label,
                quantity,base_price_kop,unit_price_kop,note) VALUES(?,?,?,?,?,?,?,?,?,?)''',
                (oid,branch,q['product_id'],q['variant_index'],q['product_name'],q['variant_label'],
                 q['quantity'],q['base_price_kop'],q['unit_price_kop'],q['note'])).lastrowid
            conn.executemany('INSERT INTO order_item_options VALUES(?,?,?,?,?,?,?)',
                [(iid,q['product_id'],*o) for o in q['options']])
        # Explicit simulation only: no money is moved or external provider contacted.
        conn.execute('''INSERT INTO payments(order_id,provider,external_id,status,amount_kop,created_at,paid_at)
                        VALUES(?, 'local_demo', ?, 'succeeded', ?, ?, ?)''',
                     (oid,'TEST-'+uuid.uuid4().hex,total,stamp,stamp))
        conn.commit()
        return {'id':code,'status':'new','total':total/100,'payment':'test_succeeded'}
    except Exception:
        conn.rollback()
        raise

def change_status(conn, code, status):
    with conn:
        cur=conn.execute('UPDATE orders SET status=? WHERE public_code=?',(status,code))
        if cur.rowcount!=1: raise ValueError('Заказ не найден')

def queue(conn, branch):
    return [dict(r) for r in conn.execute('''SELECT public_code,created_at,scheduled_at,status,total_kop FROM orders
        WHERE branch_id=? AND status IN ('new','preparing','ready')
        AND EXISTS(SELECT 1 FROM payments p WHERE p.order_id=orders.id AND p.status='succeeded'
                   AND p.amount_kop=orders.total_kop) ORDER BY created_at''',(branch,))]
