import{A as e,G as t,J as n,K as r,Mn as i,O as a,Pn as o,T as s,V as c,Xt as l,j as u}from"./index-DElIByOx.js";var d=`applications:
  - name: leave-approuter
    instances: 2
    memory: 256M
  - name: leave-srv
    instances: 2
    memory: 1G
    services:
      - hr-hana
      - hr-messaging
  - name: approval-worker
    instances: 1
    memory: 512M
    no-route: true
    services:
      - hr-messaging
`,f=`applications:
  - name: invoice-api
    instances: 2
    memory: 1G
    services:
      - invoice-postgresql
  - name: document-inbox
    instances: 1
    memory: 1G
    no-route: true
    services:
      - invoice-objectstore
      - invoice-messaging
  - name: extraction-worker
    instances: 3
    memory: 4G
    no-route: true
    services:
      - invoice-messaging
      - invoice-objectstore
  - name: erp-export
    instances: 1
    memory: 1G
    no-route: true
    services:
      - invoice-postgresql
`,p=`applications:
  - name: storefront
    instances: 4
    memory: 512M
  - name: catalog-api
    instances: 4
    memory: 2G
    services:
      - store-hana
  - name: checkout-api
    instances: 3
    memory: 2G
    services:
      - store-hana
      - orders-messaging
  - name: inventory-sync
    instances: 2
    memory: 1G
    no-route: true
    services:
      - orders-messaging
  - name: order-worker
    instances: 3
    memory: 1G
    no-route: true
    services:
      - orders-messaging
      - store-hana
  - name: search-indexer
    instances: 1
    memory: 4G
    no-route: true
    services:
      - store-hana
`,m=`applications:
  - name: device-ingest
    instances: 6
    memory: 2G
    services:
      - sensor-messaging
  - name: event-filter
    instances: 4
    memory: 4G
    no-route: true
    services:
      - sensor-messaging
  - name: anomaly-detector
    instances: 3
    memory: 8G
    no-route: true
    services:
      - sensor-messaging
  - name: metrics-api
    instances: 3
    memory: 2G
    services:
      - metrics-postgresql
  - name: archive-spool
    instances: 1
    memory: 2G
    no-route: true
    services:
      - sensor-objectstore
      - sensor-messaging
`,h=[[/postgres/,`postgresql`],[/hana/,`hana`],[/object-?store|s3/,`object-store`],[/event-?mesh|messaging|kafka|rabbit/,`messaging`]];function g(e){let t=e.toLowerCase(),n=h.find(([e])=>e.test(t));return n?n[1]:`other`}var _=1024,v={m:1,mb:1,mib:1,g:1024,gb:1024,gib:1024,t:1048576,tb:1048576};function y(e){let t=/^(\d+(?:\.\d+)?)\s*([a-z]*)$/i.exec(e.trim());if(!t)return null;let n=t[2]?v[t[2].toLowerCase()]:1;return n===void 0?null:Number(t[1])*n}var b=t=>e.find(e=>e>=t)??e[e.length-1],x=e=>e.replace(/\s+#.*$/,``).trim().replace(/^(['"])(.*)\1$/,`$2`);function S(e){let t=e.findIndex(e=>/^\s*applications\s*:/.test(e));if(t===-1)return{apps:[],services:[]};let n=[],r=new Set,i=-1,a=-1,o=null,c=!1,l=e=>{let t=x(e.replace(/^name\s*:\s*/,``));t&&r.add(g(t))},u=e=>{let t=/^([\w-]+)\s*:\s*(.*)$/.exec(e.trim());if(!t||!o)return;let[,n,r]=t;c=n===`services`&&r.trim()===``;let i=x(r);if(n===`services`){let e=/^\[(.*)\]$/.exec(i);e&&e[1].split(`,`).forEach(e=>l(e.trim()))}n===`name`&&(o.name=i),n===`instances`&&(o.instances=Number(i)),n===`memory`&&(o.memoryMb=y(i))};for(let r of e.slice(t+1)){if(!r.trim()||r.trim().startsWith(`#`))continue;let e=r.length-r.trimStart().length,t=/^\s*-\s+(.*)$/.exec(r);if(i===-1){if(!t){if(e===0)break;continue}i=e}if(t&&e===i)a=r.length-t[1].length,o={},c=!1,n.push(o),u(t[1]);else if(e<=i)break;else t&&c&&e>=a?l(t[1]):!t&&e===a&&u(r)}return{apps:n.flatMap(({name:e,instances:t,memoryMb:n},r)=>e===void 0&&t===void 0&&n===void 0?[]:[{name:e||`App ${r+1}`,instances:t??1,memoryMb:n===void 0?_:n??0}]),services:s.map(({id:e})=>e).filter(e=>r.has(e))}}function C(e,t){let n=e[t].trim().toLowerCase().split(/\s{2,}/),r=n.indexOf(`instances`),i=n.indexOf(`memory`),a=[];for(let n of e.slice(t+1)){if(!n.trim())break;let e=n.trim().split(/\s+/),t=/^(?:\d+|\?)\/(\d+)$/.exec(e[r]??``);if(!t)continue;let o=y(e[i]??``);a.push({name:e[0],instances:Number(t[1]),memoryMb:o??_,...o===null&&{memoryGuessed:!0}})}return a}function w(e,t){let n=e[t].trim().toLowerCase().split(/\s{2,}/).indexOf(`processes`),r=[];for(let i of e.slice(t+1)){if(!i.trim())break;let e=i.trim().split(/\s{2,}/),t=e[n]??``;for(let n of t.matchAll(/([\w.-]+):(?:\d+|\?)\/(\d+)/g)){let[,t,i]=n;r.push({name:t===`web`?e[0]:`${e[0]}-${t}`,instances:Number(i),memoryMb:_,memoryGuessed:!0})}}return r}function T(e){let t=e.findIndex(e=>{let t=e.trim().toLowerCase();return t.startsWith(`name`)&&(t.includes(`processes`)||t.includes(`instances`)&&t.includes(`memory`))});return t===-1?[]:e[t].toLowerCase().includes(`processes`)?w(e,t):C(e,t)}function E(e){let t=e.replaceAll(`	`,`  `).split(/\r?\n/),n=S(t),r=n.apps.length>0?n.apps:T(t),i=n.apps.length>0?n.services:[],o=[],s=r.filter(({instances:e,memoryMb:t})=>Number.isFinite(e)&&e>0&&t>0);return s.length<r.length&&o.push(`Applications without instances or with an unreadable memory size were skipped.`),s.length===0?(o.push(`No applications found. Paste a manifest.yml, or the output of cf apps.`),{apps:[],services:[],warnings:o}):(s.some(({memoryGuessed:e})=>e)&&o.push(`cf apps doesn't show memory. Every application is set to 1 GiB; set it for each one.`),s.length>a.apps&&o.push(`Only the first ${a.apps} applications are used.`),{apps:s.slice(0,a.apps).map(e=>{let t=Math.min(a.instances.max,Math.max(a.instances.min,Math.round(e.instances)));return t!==e.instances&&o.push(`${e.name} runs ${e.instances} instances; ${a.instances.max} is the most that can be entered.`),{...e,name:e.name.slice(0,a.nameLength),instances:t,memoryMb:b(e.memoryMb)}}),services:i,warnings:o})}function D({manifest:e,cpu:n,volumes:r,peakFactor:i,loadPercent:a,...o}){let{apps:s,services:c}=E(e),l={...t(),apps:s.map(e=>{let t=r?.[e.name];return{...e,vcpus:n[e.name],...t&&{volumeGib:t}}}),services:c,loadPercent:a,peakFactor:i};return{...o,group:`migration`,manifest:e,answers:l}}var O=[D({id:`leave-requests`,title:`Employee Leave Requests`,exercises:`Move a Fiori portal, a CAP service and an approval worker. Employee records stay in SAP HANA Cloud.`,manifest:d,cpu:{"leave-approuter":.125,"leave-srv":.5,"approval-worker":.25},loadPercent:30,peakFactor:2}),D({id:`invoice-processing`,title:`Invoice Processing`,exercises:`Process weekday batches of invoices. The inbox and ERP export each need space to stage files.`,manifest:f,cpu:{"invoice-api":.5,"document-inbox":.25,"extraction-worker":1,"erp-export":.25},volumes:{"document-inbox":48,"erp-export":16},loadPercent:12,peakFactor:3}),D({id:`online-store`,title:`Online Store`,exercises:`Scale the storefront, catalog and checkout for busy shopping days. Keep a local search index.`,manifest:p,cpu:{storefront:.25,"catalog-api":.5,"checkout-api":.5,"inventory-sync":.25,"order-worker":.5,"search-indexer":1},volumes:{"search-indexer":96},loadPercent:60,peakFactor:1.5}),D({id:`factory-telemetry`,title:`Factory Telemetry`,exercises:`Filter sensor readings and detect anomalies around the clock. Buffer events before archiving them in Object Store.`,manifest:m,cpu:{"device-ingest":.5,"event-filter":1,"anomaly-detector":2,"metrics-api":.5,"archive-spool":.5},volumes:{"archive-spool":256},loadPercent:0,peakFactor:1})];function k(e){let t=c(e),a=l(e.loadPercent),s=u.find(({factor:t})=>t===e.peakFactor),d=t.reduce((e,t)=>e+t,0);return[o(e.apps.length,`application`),`${i(n(e).vcpus)} vCPU`,`${i(r(e))} GiB memory`,d?`${i(d)} GiB storage`:`No local storage`,s?`${a} (${s.summary})`:a].join(` · `)}export{k as n,E as r,O as t};