#!/usr/bin/env python3
"""Handoff: verify delivery and serve exclusively a configured local build."""
import argparse, hashlib, json, pathlib, sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse
root = pathlib.Path(__file__).resolve().parent

def verify_delivery():
    manifest=root/'ENTREGA-SHA256.txt'
    errors=[]; count=0
    for line in manifest.read_text(encoding='utf-8').splitlines():
        digest, name=line.split('  ',1); p=(root/name).resolve(); count+=1
        if not p.is_relative_to(root) or not p.is_file() or hashlib.sha256(p.read_bytes()).hexdigest()!=digest: errors.append(name)
    if errors:
        print('INTEGRIDADE FALHOU: '+', '.join(errors),file=sys.stderr);return False
    print(f'Kamby Pilot Handoff — {count} ficheiros entregues verificados.',flush=True);return True

class Handler(SimpleHTTPRequestHandler):
    origin=None
    def end_headers(self):
        self.send_header('Cache-Control','no-cache')
        self.send_header('Content-Security-Policy',"connect-src 'self' "+self.origin+' '+self.origin.replace('http:','ws:',1)+"; img-src 'self' data: blob: "+self.origin+"; base-uri 'none'; object-src 'none'; frame-ancestors 'none'")
        super().end_headers()

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--verificar',action='store_true');parser.add_argument('--porta',type=int,default=41823);args=parser.parse_args()
    if not verify_delivery():return 1
    if args.verificar:return 0
    directory=root/'dist-local'
    try:
        marker=json.loads((directory/'BUILD-TARGET.json').read_text()); origin=marker['supabaseOrigin']; u=urlparse(origin)
        if marker['target']!='local' or u.scheme!='http' or u.hostname not in ('127.0.0.1','localhost','::1') or u.username or u.password or u.path or u.query or u.fragment or any(c.isspace() for c in origin):raise ValueError('Build não é local')
        config=(directory/'catalogue-config.js').read_text();match=json.loads(config.split('Object.freeze(',1)[1].rsplit(');',1)[0]);key=match['publishableKey']
        if match['supabaseUrl']!=origin or 'fixture' in key.lower():raise ValueError('Chave de ensaio não pode iniciar a aplicação')
        for p in directory.rglob('*'):
            if p.suffix in ('.js','.html') and 'wbjhhkjriqeloiinvbii' in p.read_text():raise ValueError('Referência à conta retirada')
        Handler.origin=origin
    except (OSError,ValueError,KeyError,IndexError,TypeError) as exc:
        print('ARRANQUE BLOQUEADO: '+str(exc)+'\nConsulta 00-ABRIR-PRIMEIRO.md e gera um build local real.',file=sys.stderr);return 2
    server=ThreadingHTTPServer(('127.0.0.1',args.porta),partial(Handler,directory=str(directory)))
    print(f'Directório: {directory}\nhttp://127.0.0.1:{server.server_port}/ · backend exclusivamente local: {origin}',flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()
    return 0
if __name__=='__main__':sys.exit(main())
