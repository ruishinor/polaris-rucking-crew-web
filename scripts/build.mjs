import {readFile,mkdir,writeFile,copyFile} from 'node:fs/promises';
import {validate,render} from '../src/site.mjs';
const root=new URL('../',import.meta.url);
const {pages,nav,footer}=JSON.parse(await readFile(new URL('content/pages.json',root),'utf8'));
validate(pages,nav,footer);
const out=new URL('dist/',root);
await mkdir(out);
await mkdir(new URL('assets/',out));
await copyFile(new URL('src/site.css',root),new URL('assets/site.css',out));
for(const page of pages){const dir=new URL('.'+page.path,out);await mkdir(dir,{recursive:true});await writeFile(new URL('index.html',dir),render(page,nav,footer));}
await writeFile(new URL('robots.txt',out),'User-agent: *\nDisallow: /\n');
await writeFile(new URL('404.html',out),render({path:'/404/',title:'Page not found',description:'The requested page could not be found.',sections:[{heading:'Find your way back',paragraph:'Return to the homepage to find current information.',links:[['Home','/']]}]},nav,footer));
console.log('Built '+pages.length+' candidate pages. Not for deployment.');
