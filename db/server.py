"""Local three-tier demo. Never expose this unauthenticated training server publicly."""
import argparse
from contextlib import closing
import json
import sqlite3
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
from database import ROOT, DB, connect, init_db, create_order, change_status, queue

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(ROOT/'dist'),**kwargs)

    def json_response(self, code, payload):
        data=json.dumps(payload,ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.end_headers(); self.wfile.write(data)

    def do_GET(self):
        path=urlparse(self.path)
        if not path.path.startswith('/api/'): return super().do_GET()
        if path.path=='/api/health': return self.json_response(200,{'database':'sqlite','demo':True})
        branch=parse_qs(path.query).get('branch',[''])[0]
        with closing(connect(self.server.db_path)) as db:
            if not db.execute('SELECT 1 FROM branches WHERE id=?',(branch,)).fetchone():
                return self.json_response(400,{'error':'Укажите существующую кофейню'})
            if path.path=='/api/menu':
                result=[dict(r) for r in db.execute('SELECT * FROM v_branch_menu WHERE branch_id=? ORDER BY category,name',(branch,))]
                return self.json_response(200,result)
            if path.path=='/api/queue': return self.json_response(200,queue(db,branch))
        return self.json_response(404,{'error':'Неизвестный маршрут'})

    def do_POST(self):
        path=urlparse(self.path).path
        if path not in ('/api/orders','/api/status'):
            return self.json_response(404,{'error':'Неизвестный маршрут'})
        try:
            if not self.headers.get('Content-Type','').startswith('application/json'):
                raise ValueError('Ожидается JSON')
            length=int(self.headers.get('Content-Length','0'))
            if not 0<length<=512000: raise ValueError('Недопустимый размер запроса')
            payload=json.loads(self.rfile.read(length))
            # The demo is loopback-only; no real user data, no production authentication.
            if not isinstance(payload,dict): raise ValueError('Ожидается объект JSON')
            with closing(connect(self.server.db_path)) as db:
                if path=='/api/orders': return self.json_response(201,create_order(db,payload))
                change_status(db,payload['id'],payload['status'])
                return self.json_response(200,{'id':payload['id'],'status':payload['status']})
        except (ValueError,TypeError,KeyError,AttributeError,ArithmeticError,sqlite3.IntegrityError) as e:
            return self.json_response(400,{'error':str(e)})

def make_server(port=8000, db_path=DB):
    server=ThreadingHTTPServer(('127.0.0.1',port),Handler)
    server.db_path=db_path
    return server

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',type=int,default=8000)
    args=parser.parse_args()
    if not DB.exists(): init_db()
    server=make_server(args.port)
    print(f'Локальный демосервер: http://127.0.0.1:{server.server_port}',flush=True)
    server.serve_forever()
