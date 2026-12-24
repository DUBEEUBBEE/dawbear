"""Read-only static-site release check. Run from repo root: python .github/qa/site_integrity.py.
Works on exported site files; does not deploy, upload, or process audio.
"""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
import argparse, json, xml.etree.ElementTree as ET
from collections import Counter

DOMAIN = 'https://dawbear.tech'
HOST = 'dawbear.tech'
TOOLS = {
    'tools/bpm-key.html': 'song',
    'tools/audio-analysis.html': 'file',
    'tools/tap-tempo.html': 'tap',
    'tools/online-piano.html': 'tap',
}

class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.title = []; self.title_open = False
        self.canonical = []; self.description = []; self.robots = []
        self.h1 = 0; self.ids = []; self.links = []; self.assets = []; self.jsonld=[]
        self.ld_open = False; self.ld_text = []; self.no_alt = 0
        self.feed(text)
    def handle_starttag(self, tag, pairs):
        a = dict(pairs)
        if a.get('id'): self.ids.append(a['id'])
        if tag == 'title': self.title_open = True
        if tag == 'h1': self.h1 += 1
        if tag == 'meta':
            name = (a.get('name') or '').lower()
            if name == 'description': self.description.append(a.get('content',''))
            if name == 'robots': self.robots.append(a.get('content',''))
        if tag == 'link':
            rel=(a.get('rel') or '').lower().split()
            if 'canonical' in rel: self.canonical.append(a.get('href'))
            elif any(x in rel for x in ['stylesheet','icon','preload','modulepreload']): self.assets.append(a.get('href'))
        if tag == 'a' and a.get('href'): self.links.append(a['href'])
        if tag in ['script','img','audio','source','video'] and a.get('src'): self.assets.append(a['src'])
        if tag=='img' and 'alt' not in a: self.no_alt+=1
        if tag == 'script' and a.get('type') == 'application/ld+json':
            self.ld_open = True; self.ld_text = []
    def handle_startendtag(self,tag,a): self.handle_starttag(tag,a);self.handle_endtag(tag)
    def handle_endtag(self, tag):
        if tag=='title': self.title_open=False
        if tag=='script' and self.ld_open:
            self.ld_open=False;self.jsonld.append(''.join(self.ld_text))
    def handle_data(self,data):
        if self.title_open:self.title.append(data)
        if self.ld_open:self.ld_text.append(data)

def local_path(url, ref):
    u=urlsplit(urljoin(url,ref or ''))
    if u.scheme not in ['https','http'] or u.netloc.lower()!=HOST:return None
    return unquote(u.path).lstrip('/') or 'index.html'

def run(root, inventory_file=None):
    # During a local patch review, use a read-only manifest of unchanged Git blobs;
    # CI's checked-out repository needs no manifest.
    paths = set()
    if inventory_file:
        t=json.loads(inventory_file.read_text())
        paths={x['path'] for x in t['tree'] if x['type']=='blob'}
    def exists(k):return (root/k).is_file() or k in paths
    req=json.loads((root/'.github/qa/required-routes.json').read_text())
    sm=ET.parse(root/'sitemap.xml').getroot()
    ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
    urls=[x.text for x in sm.findall('s:url/s:loc',ns)]
    issues=[]
    if len(urls)!=len(set(urls)):issues.append('duplicate sitemap URL')
    if set(req)-set(urls):issues.append('required sitemap URLs absent: '+str(sorted(set(req)-set(urls))[:12]))
    titles=Counter(); linked=set(); parsed={}
    for u in urls:
        k=local_path(DOMAIN+'/',u)
        if not k or not u.startswith(DOMAIN+'/') or urlsplit(u).query or urlsplit(u).fragment:
            issues.append(f'bad sitemap URL {u}');continue
        if not (root/k).is_file():
            issues.append(f'sitemap page missing {k}');continue
        doc=Page((root/k).read_text(encoding='utf-8'))
        parsed[k]=doc
        title=' '.join(''.join(doc.title).split())
        titles[title]+=1
        if doc.canonical != [u] or doc.h1!=1 or not title or len(doc.description)!=1 or not doc.description[0].strip():
            issues.append(f'page metadata incomplete {k}')
        if any('noindex' in x.lower() for x in doc.robots):issues.append(f'noindex sitemap page {k}')
        if doc.no_alt:issues.append(f'missing image alt {k}')
        for s in doc.jsonld:
            try:json.loads(s)
            except Exception:issues.append(f'invalid structured data {k}')
        for r in doc.links+doc.assets:
            t=local_path(u,r)
            if not t:continue
            if r.startswith('#'):continue
            if t.endswith('/'):t+='index.html'
            if not exists(t):issues.append(f'{k}: missing local target {r}')
            if t in [local_path(u,x) for x in doc.links]:linked.add(t)
    for t,n in titles.items():
        if n>1:issues.append(f'duplicate title ({n}) {t}')
    for k in TOOLS:
        if k not in parsed:issues.append('missing tool '+k)
        elif k not in linked:issues.append('unlinked tool '+k)
    if 'lab.html' not in parsed or 'index.html' not in parsed:issues.append('missing primary hub')
    all_lessons=[u for u in urls if '/2026/' in u]
    if len(all_lessons)<341:issues.append('lesson count smaller than preserved 341')
    print(f'{len(urls)} sitemap URLs, {len(all_lessons)} preserved course routes; {len(issues)} issues')
    for issue in sorted(set(issues))[:50]:print(issue)
    return not issues

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--root',type=Path,default=Path('.'))
    p.add_argument('--inventory',type=Path)
    a=p.parse_args()
    raise SystemExit(0 if run(a.root,a.inventory) else 1)
