import pg from 'pg';
const { Client }=pg;let last;
for(let i=0;i<40;i++){const c=new Client({host:process.env.DB_HOST||'127.0.0.1',port:Number(process.env.DB_PORT||5432),database:process.env.DB_NAME||'linkgo',user:process.env.DB_USER||'linkgo',password:process.env.DB_PASSWORD||'linkgo_dev_password'});try{await c.connect();await c.query('select 1');await c.end();console.log('Database ready.');process.exit(0)}catch(e){last=e;await c.end().catch(()=>{});await new Promise(r=>setTimeout(r,1500))}}
throw last||new Error('Database not ready');
