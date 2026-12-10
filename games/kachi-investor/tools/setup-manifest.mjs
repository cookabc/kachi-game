import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const ctx=vm.createContext({window:{}});vm.runInContext(fs.readFileSync(path.join(root,'game/rules.js'),'utf8'),ctx);
const rules=ctx.window.GAME_RULES;
const sample=rules.env.observe(rules.init(1042,{rand:()=>.2}));
const properties=Object.fromEntries(Object.entries(sample).map(([key,value])=>[key,typeof value==='boolean'?{type:'boolean'}:typeof value==='number'?{type:'number'}:{type:'string',maxLength:100}]));
const actionIDs=new Set(['continue']);for(let phase=0;phase<6;phase++)for(const walletCase of ['secret','network'])for(const a of rules.actions({...rules.init(1042,{rand:()=>.2}),index:phase,spec:{walletCase}}))actionIDs.add(a.id);
const manifest={
 id:'kachi-investor',title:'Kachi 投资练习室',titleZh:'Kachi 交易街',version:'0.1.1',engine:'plain',entry:'game/index.html',
 domain:'Original educational investment simulation: stocks, options and digital-asset safety',
 knowledgeGoal:'根据订单价格、收益结构和资金边界，完成六段虚构投资委托。',genre:'Turn-based investment adventure',minutes:8,
 template:'browser',viewport:{width:1280,height:800},platforms:['desktop','phone'],
 claims:{knowledge:true,agents:true},
 i18n:{locales:['zh-CN'],default:'zh-CN',dir:'game/i18n',viewports:{phone:{width:390,height:844,dpr:1}}},
 art:{line:'gen'},style:{source:'project',artBible:'design/art.md',palette:'design/palette.json',fonts:[]},
 look:{dimension:'2d',style:'cel-shaded',stylisation:'Outlined hand-painted miniature trading town',palette:['#173e42','#fff8e6','#edbe58','#23686c','#ac3b38'],camera:'Fixed orthographic town plaza, recomposed portrait commission board',conceit:'A broker owl guides six stamped commissions through a financial neighbourhood'},
 notext:{textDriven:true},world:{layout:'non-spatial'},life:{cast:'scene',dialogue:'barks',depth:'flat'},
 ux:{consequences:'reaction',numericMeters:false,turnLimits:false,loss:'event'},
 playtest:{episodes:12,randomEpisodes:40,idleEpisodes:6,maxSteps:16,minWinSteps:12,rollouts:2,rolloutDepth:12},
 baselines:{informed:'agents/informed.mjs'},
 coverage:{content:rules.phases},
 shots:{visits:[{kind:'phase',id:'options',seed:1042}]},
 env:{version:2,maxSteps:16,observationSpace:{type:'object',properties},actionSpace:Object.fromEntries([...actionIDs].map(id=>[id,{}])),seats:{mode:'turn',ids:['player']},tasks:{difficulties:[0,1,2],defaultDifficulty:1,scenarios:['commissions'],splits:{train:{from:100000,to:199999},heldout:{from:400000,to:499999},showcase:{from:700000,to:709999}}},capabilities:[{id:'risk-bounded-decisions',description:'选择满足可见资金约束的交易，在未揭晓的市场波动中完成委托。',eval:{split:'heldout',scenario:'commissions',metrics:['success','score','cash']},leakCheck:'改变尚未发生的期权价格和尾盘涨跌，当前公开观测与合法动作不变。'}]},
};
fs.writeFileSync(path.join(root,'ga.json'),JSON.stringify(manifest,null,2)+'\n');
console.log('Updated Kachi manifest and deterministic environment declaration.');
