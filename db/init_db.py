from contextlib import closing
from database import DB, init_db, connect
if __name__ == '__main__':
    init_db()
    with closing(connect()) as db:
        for table in ('branches','branch_hours','categories','products','menu_entries','variants','modifier_groups','modifier_options','group_options'):
            print(table,db.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0])
        print('integrity_check:',db.execute('PRAGMA integrity_check').fetchone()[0])
