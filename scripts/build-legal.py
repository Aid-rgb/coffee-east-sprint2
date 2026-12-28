from pathlib import Path
from html import escape
root=Path(__file__).resolve().parents[1]
for source in (root/'docs/legal').glob('*.txt'):
    lines=source.read_text().splitlines(); title=lines.pop(0); body=[]; in_list=False
    for line in lines:
        if not line.strip(): continue
        is_list=line.startswith('- ')
        if in_list and not is_list: body.append('</ul>'); in_list=False
        if is_list and not in_list: body.append('<ul>'); in_list=True
        tag='li' if is_list else 'h2' if line.startswith('## ') else 'p'
        text=escape(line[2:] if is_list else line[3:] if tag=='h2' else line)
        text=text.replace('info@coffeeeast.ru','<a href="mailto:info@coffeeeast.ru">info@coffeeeast.ru</a>').replace('+7 (978) 026-33-73','<a href="tel:+79780263373">+7 (978) 026-33-73</a>')
        body.append(f'<{tag}>{text}</{tag}>')
    if in_list: body.append('</ul>')
    nav='<nav class="legal-links"><a href="/offer.html">Оферта</a><a href="/privacy.html">Конфиденциальность</a><a href="/terms.html">Соглашение</a><a href="/contacts.html">Контакты</a></nav>'
    html=f'<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(title)} — Coffee east</title><link rel="stylesheet" href="/style.css?v=9"><script src="/legal-theme.js" defer></script></head><body class="legal-page"><main class="legal-document"><a class="legal-back" href="/#menu">← Вернуться в меню</a><h1>{escape(title)}</h1>{"".join(body)}{nav}</main></body></html>'
    (root/'dist'/f'{source.stem}.html').write_text(html)
