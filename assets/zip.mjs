// Strict ZIP STORE subset used by Lab_R. Reject ambiguous, compressed and linked entries.
import {validPath,MAX_PROJECT,MAX_FILE} from './core.mjs';
import {checkedTree,MAX_ENTRIES,checkedSize} from './security.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const table=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0;});
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function head(n){const bytes=new Uint8Array(n),v=new DataView(bytes.buffer);return {bytes,u16:(o,x)=>v.setUint16(o,x,true),u32:(o,x)=>v.setUint32(o,x,true)};}
const bad=()=>new Error('Archivio ZIP non valido o non supportato. Usa uno ZIP esportato da Lab_R.');
export function makeZip(entries){
 if(!Array.isArray(entries)||entries.length>MAX_ENTRIES)throw bad();checkedTree(entries.map(e=>e[0]));
 let offset=0,centralSize=0,total=0;const local=[],central=[];
 for(const [name,value] of entries){if(!(value instanceof Uint8Array))throw bad();const data=value;total+=checkedSize(data.length);if(total>MAX_PROJECT)throw bad();const n=enc.encode(name),crc=crc32(data);const h=head(30);h.u32(0,0x04034b50);h.u16(4,20);h.u16(6,0x800);h.u32(14,crc);h.u32(18,data.length);h.u32(22,data.length);h.u16(26,n.length);h.u16(12,33);local.push(h.bytes,n,data);const c=head(46);c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(8,0x800);c.u16(14,33);c.u32(16,crc);c.u32(20,data.length);c.u32(24,data.length);c.u16(28,n.length);c.u32(42,offset);central.push(c.bytes,n);centralSize+=46+n.length;offset+=30+n.length+data.length;}
 const e=head(22);e.u32(0,0x06054b50);e.u16(8,entries.length);e.u16(10,entries.length);e.u32(12,centralSize);e.u32(16,offset);return new Blob([...local,...central,e.bytes],{type:'application/zip'});
}
export function readZip(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength>MAX_PROJECT+4*1024*1024||buffer.byteLength<22)throw bad();const bytes=new Uint8Array(buffer),v=new DataView(buffer);const u16=o=>v.getUint16(o,true),u32=o=>v.getUint32(o,true);const e=bytes.length-22;
 if(u32(e)!==0x06054b50||u16(e+20)!==0||u16(e+4)!==0||u16(e+6)!==0)throw bad();const count=u16(e+10),csize=u32(e+12),coff=u32(e+16);if(count>MAX_ENTRIES||u16(e+8)!==count||coff+csize!==e)throw bad();let p=coff,total=0,next=0;const records=[];
 for(let i=0;i<count;i++){
  if(p+46>e||u32(p)!==0x02014b50)throw bad();const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),size=u32(p+20),raw=u32(p+24),nl=u16(p+28),xl=u16(p+30),cl=u16(p+32),off=u32(p+42);
  if(flags!==0x800||method!==0||size!==raw||size>MAX_FILE||!nl||nl>2048||xl||cl||u16(p+34)||u16(p+36)||u32(p+38)||u16(p+4)!==20||u16(p+6)!==20||p+46+nl>e||off!==next||off+30>coff||u32(off)!==0x04034b50)throw bad();
  const name=dec.decode(bytes.subarray(p+46,p+46+nl));const lnl=u16(off+26),lxl=u16(off+28),start=off+30+lnl;
  if(!validPath(name)||lxl||lnl!==nl||start+size>coff||u16(off+4)!==20||u16(off+6)!==flags||u16(off+8)!==method||u32(off+10)!==u32(p+12)||u32(off+14)!==crc||u32(off+18)!==size||u32(off+22)!==size||dec.decode(bytes.subarray(off+30,start))!==name)throw bad();
  total+=size;if(total>MAX_PROJECT)throw bad();records.push({name,start,size,crc});next=start+size;p+=46+nl;
 }
 if(p!==e||next!==coff)throw bad();checkedTree(records.map(r=>r.name));for(const r of records){if(crc32(bytes.subarray(r.start,r.start+r.size))!==r.crc)throw bad();}
 return new Map(records.map(r=>[r.name,bytes.slice(r.start,r.start+r.size)]));
}
