const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const [root,port]=process.argv.slice(2);
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.mp4':'video/mp4','.mp3':'audio/mpeg','.woff2':'font/woff2','.json':'application/json','.gif':'image/gif'};
http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 const uri=decodeURIComponent(url.pathname);
 const file=path.resolve(root,'.'+(uri.endsWith('/')?uri+'index.html':uri));
 if(!file.startsWith(path.resolve(root)+path.sep)){res.writeHead(403).end();return;}
 fs.stat(file,(err,size)=>{
  if(err||!size.isFile()){res.writeHead(404).end();return;}
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
  const from=range?Number(range[1]):0, to=range?Math.min(range[2]?Number(range[2]):size.size-1,size.size-1):size.size-1;
  if(from>to){res.writeHead(416).end();return;}
  res.writeHead(range?206:200,{
   'content-type':mime[path.extname(file)]||'application/octet-stream',
   'accept-ranges':'bytes','content-length':to-from+1,
   ...(range?{'content-range':`bytes ${from}-${to}/${size.size}`}:{})
  });
  if(req.method==='HEAD'){res.end();return;}
  const stream=fs.createReadStream(file,{start:from,end:to});
  res.on('close',()=>stream.destroy());
  stream.on('error',()=>res.destroy());
  stream.pipe(res);
 });
}).listen({host:'127.0.0.1',port:Number(port),backlog:512});
