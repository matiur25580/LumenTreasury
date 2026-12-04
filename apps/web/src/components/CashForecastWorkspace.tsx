import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Activity, CalendarClock, Plus, RefreshCw, ShieldAlert, TrendingDown, TrendingUp } from "lucide-react";

type Account = { _id: string; accountName: string; accountReference: string; currency: string; legalEntityId: string | { _id: string; name: string; code: string } };
type Scenario = { _id: string; name: string; scenarioType: string; horizonDays: number; inflowMultiplier: number; outflowMultiplier: number; applyConfidenceWeighting: boolean };
type CashFlow = { _id: string; direction: "inflow" | "outflow"; amount: string | { $numberDecimal: string }; currency: string; dueDate: string; category: string; description: string; status: string; bankAccountId: string | { accountName: string } };
type ForecastPoint = { date: string; openingBalance: string; inflows: string; outflows: string; closingBalance: string };
type ForecastRun = { _id: string; scenarioId: string | { name: string }; bankAccountId: string | { accountName: string }; currency: string; asOfDate: string; horizonDays: number; startingBalance: string; endingBalance: string; lowestBalance: string; shortfallDays: number; points: ForecastPoint[]; generatedAt: string };
type Props = { organizationId: string; accessToken: string; role: string; onAccessTokenChange: (token: string) => void };
const API = "http://localhost:4000/api/v1";
const categories = ["customer_receipt","supplier_payment","payroll","tax","debt_service","capital_expenditure","other"];
function localDateTime(){const now=new Date();return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,16);}
function decimal(value: string | { $numberDecimal: string }){return typeof value==="object"?value.$numberDecimal:String(value);}
function dateText(value:string){return new Date(value).toLocaleString();}

export default function CashForecastWorkspace({organizationId,accessToken,role,onAccessTokenChange}:Props){
 const [accounts,setAccounts]=useState<Account[]>([]);
 const [scenarios,setScenarios]=useState<Scenario[]>([]);
 const [flows,setFlows]=useState<CashFlow[]>([]);
 const [runs,setRuns]=useState<ForecastRun[]>([]);
 const [selectedRun,setSelectedRun]=useState<ForecastRun|null>(null);
 const [snapshot,setSnapshot]=useState({accountId:"",balance:"",snapshotDate:localDateTime(),note:""});
 const [flow,setFlow]=useState({accountId:"",direction:"outflow",amount:"",dueDate:localDateTime(),category:"supplier_payment",description:"",counterparty:"",confidencePct:"100"});
 const [scenario,setScenario]=useState({name:"Base case",description:"",scenarioType:"baseline",horizonDays:"90",inflowMultiplier:"1",outflowMultiplier:"1",applyConfidenceWeighting:true});
 const [runInput,setRunInput]=useState({accountId:"",scenarioId:""});
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const canManage=["owner","admin","treasury_manager"].includes(role);
 const canRun=canManage||role==="treasury_analyst";

 const request=useCallback(async<T,>(path:string,init:RequestInit={})=>{
  const headers=new Headers(init.headers);headers.set("Authorization","Bearer "+accessToken);headers.set("X-Organization-Id",organizationId);
  if(init.body&&!(init.body instanceof FormData))headers.set("Content-Type","application/json");
  let response=await fetch(API+path,{...init,headers,credentials:"include"});
  if(response.status===401){
   const refresh=await fetch(API+"/auth/refresh",{method:"POST",credentials:"include"});
   if(refresh.ok){const tokenBody=await refresh.json();onAccessTokenChange(tokenBody.data.accessToken);headers.set("Authorization","Bearer "+tokenBody.data.accessToken);response=await fetch(API+path,{...init,headers,credentials:"include"});}
  }
  const body=response.status===204?null:await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(body?.error?.message??"Treasury request failed.");
  return body as T;
 },[accessToken,organizationId,onAccessTokenChange]);

 const load=useCallback(async()=>{
  setLoading(true);setError("");
  try{
   const [accountData,scenarioData,flowData,runData]=await Promise.all([
    request<{data:Account[]}>("/treasury/accounts?status=active&limit=100"),
    request<{data:Scenario[]}>("/treasury/forecast-scenarios"),
    request<{data:CashFlow[]}>("/treasury/cash-flows?page=1&limit=50"),
    request<{data:ForecastRun[]}>("/treasury/forecast-runs"),
   ]);
   setAccounts(accountData.data);setScenarios(scenarioData.data);setFlows(flowData.data);setRuns(runData.data);
   setSnapshot(v=>({...v,accountId:v.accountId||accountData.data[0]?._id||""}));
   setFlow(v=>({...v,accountId:v.accountId||accountData.data[0]?._id||""}));
   setRunInput(v=>({...v,accountId:v.accountId||accountData.data[0]?._id||"",scenarioId:v.scenarioId||scenarioData.data[0]?._id||""}));
  }catch(e){setError(e instanceof Error?e.message:"Unable to load forecast workspace.");}
  finally{setLoading(false);}
 },[request]);
 useEffect(()=>{void load();},[load]);

 const saveSnapshot=async(e:FormEvent)=>{
  e.preventDefault();setBusy(true);setError("");setNotice("");
  try{await request("/treasury/cash-snapshots",{method:"POST",body:JSON.stringify({bankAccountId:snapshot.accountId,snapshotDate:new Date(snapshot.snapshotDate).toISOString(),balance:snapshot.balance,source:"manual",note:snapshot.note})});setNotice("Manual cash snapshot recorded. It is operator-entered, not bank-verified.");setSnapshot(v=>({...v,balance:"",note:""}));await load();}
  catch(e){setError(e instanceof Error?e.message:"Unable to record snapshot.");}finally{setBusy(false);}
 };
 const saveFlow=async(e:React.FormEvent)=>{
  e.preventDefault();const account=accounts.find(a=>a._id===flow.accountId);const legalEntityId=typeof account?.legalEntityId==="object"?account.legalEntityId._id:account?.legalEntityId;
  if(!legalEntityId){setError("The selected bank account is missing a legal entity link.");return;}
  setBusy(true);setError("");setNotice("");
  try{await request("/treasury/cash-flows",{method:"POST",body:JSON.stringify({bankAccountId:flow.accountId,legalEntityId,direction:flow.direction,amount:flow.amount,dueDate:new Date(flow.dueDate).toISOString(),category:flow.category,description:flow.description,counterparty:flow.counterparty,confidencePct:Number(flow.confidencePct),status:"planned"})});setNotice("Planned cash flow recorded.");setFlow(v=>({...v,amount:"",description:"",counterparty:""}));await load();}
  catch(e){setError(e instanceof Error?e.message:"Unable to record cash flow.");}finally{setBusy(false);}
 };
 const saveScenario=async(e:React.FormEvent)=>{
  e.preventDefault();setBusy(true);setError("");setNotice("");
  try{const result=await request<{data:Scenario}>("/treasury/forecast-scenarios",{method:"POST",body:JSON.stringify({...scenario,horizonDays:Number(scenario.horizonDays),inflowMultiplier:Number(scenario.inflowMultiplier),outflowMultiplier:Number(scenario.outflowMultiplier)})});setNotice("Forecast scenario created.");setScenario(v=>({...v,name:""}));await load();setRunInput(v=>({...v,scenarioId:result.data._id}));}
  catch(e){setError(e instanceof Error?e.message:"Unable to create scenario.");}finally{setBusy(false);}
 };
 const generate=async(e:React.FormEvent)=>{
  e.preventDefault();setBusy(true);setError("");setNotice("");
  try{const result=await request<{data:ForecastRun}>("/treasury/forecast-runs",{method:"POST",body:JSON.stringify({bankAccountId:runInput.accountId,scenarioId:runInput.scenarioId})});setSelectedRun(result.data);setNotice("Forecast generated with explicit scenario assumptions.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Unable to generate forecast.");}finally{setBusy(false);}
 };
 const changeFlow=async(item:CashFlow,status:"confirmed"|"cancelled")=>{
  setBusy(true);setError("");setNotice("");
  try{await request("/treasury/cash-flows/"+item._id+"/status",{method:"PATCH",body:JSON.stringify({status})});setNotice("Cash flow marked "+status+".");await load();}
  catch(e){setError(e instanceof Error?e.message:"Unable to update cash flow.");}finally{setBusy(false);}
 };
 const accountName=(item:CashFlow)=>typeof item.bankAccountId==="object"?item.bankAccountId.accountName:"Bank account";

 return <section className="forecast-workspace" id="cash-forecast">
  <div className="forecast-heading"><div><p className="eyebrow">MILESTONE 7 · LIQUIDITY PLANNING</p><h2>Cash forecasting workspace</h2><p>Record cash assumptions, build scenarios and generate explainable projections.</p></div><span className="forecast-status"><Activity size={14}/> Scenario-based</span></div>
  <div className="forecast-safety"><ShieldAlert size={16}/><span>Forecasts are deterministic planning scenarios based on operator-entered snapshots and cash flows. They are not bank-confirmed balances, guaranteed predictions or financial advice.</span></div>
  {error&&<p className="forecast-error" role="alert">{error}</p>}{notice&&<p className="forecast-notice" role="status">{notice}</p>}
  <div className="forecast-grid">
   <article className="forecast-panel">
    <div className="forecast-panel-title"><CalendarClock size={16}/><div><h3>Cash balance snapshot</h3><p>Set the opening balance for a forecast.</p></div></div>
    {canManage?<form className="forecast-form" onSubmit={saveSnapshot}>
     <label>Bank account<select required value={snapshot.accountId} onChange={e=>setSnapshot(v=>({...v,accountId:e.target.value}))}>{accounts.map(a=><option key={a._id} value={a._id}>{a.accountName} · {a.accountReference} · {a.currency}</option>)}</select></label>
     <label>Balance<input required value={snapshot.balance} onChange={e=>setSnapshot(v=>({...v,balance:e.target.value}))} placeholder="125000.0000" inputMode="decimal"/></label>
     <label>Snapshot date<input required type="datetime-local" value={snapshot.snapshotDate} onChange={e=>setSnapshot(v=>({...v,snapshotDate:e.target.value}))}/></label>
     <label>Note<textarea rows={2} maxLength={500} value={snapshot.note} onChange={e=>setSnapshot(v=>({...v,note:e.target.value}))}/></label>
     <button className="primary" disabled={busy||!accounts.length}>{busy?"Saving…":"Record manual snapshot"}</button>
    </form>:<p className="forecast-empty">Your role is read-only for cash balance snapshots.</p>}
   </article>
   <article className="forecast-panel">
    <div className="forecast-panel-title"><TrendingUp size={16}/><div><h3>Planned cash flow</h3><p>Capture expected inflows and outflows.</p></div></div>
    {canManage?<form className="forecast-form" onSubmit={saveFlow}>
     <label>Bank account<select required value={flow.accountId} onChange={e=>setFlow(v=>({...v,accountId:e.target.value}))}>{accounts.map(a=><option key={a._id} value={a._id}>{a.accountName} · {a.currency}</option>)}</select></label>
     <div className="forecast-form-row"><label>Direction<select value={flow.direction} onChange={e=>setFlow(v=>({...v,direction:e.target.value}))}><option value="inflow">Inflow</option><option value="outflow">Outflow</option></select></label><label>Amount<input required value={flow.amount} onChange={e=>setFlow(v=>({...v,amount:e.target.value}))} placeholder="25000.00" inputMode="decimal"/></label></div>
     <div className="forecast-form-row"><label>Due date<input required type="datetime-local" value={flow.dueDate} onChange={e=>setFlow(v=>({...v,dueDate:e.target.value}))}/></label><label>Confidence %<input type="number" min="0" max="100" value={flow.confidencePct} onChange={e=>setFlow(v=>({...v,confidencePct:e.target.value}))}/></label></div>
     <label>Category<select value={flow.category} onChange={e=>setFlow(v=>({...v,category:e.target.value}))}>{categories.map(c=><option key={c} value={c}>{c.replace(/_/g," ")}</option>)}</select></label>
     <label>Description<input required minLength={3} maxLength={500} value={flow.description} onChange={e=>setFlow(v=>({...v,description:e.target.value}))}/></label>
     <label>Counterparty <span className="muted">Optional</span><input maxLength={180} value={flow.counterparty} onChange={e=>setFlow(v=>({...v,counterparty:e.target.value}))}/></label>
     <button className="primary" disabled={busy||!accounts.length}>Add planned cash flow</button>
    </form>:<p className="forecast-empty">Your role is read-only for cash flow planning.</p>}
   </article>
   <article className="forecast-panel">
    <div className="forecast-panel-title"><Activity size={16}/><div><h3>Scenario assumptions</h3><p>Version the forecast horizon and multipliers.</p></div></div>
    {canManage?<form className="forecast-form" onSubmit={saveScenario}>
     <label>Scenario name<input required minLength={3} maxLength={120} value={scenario.name} onChange={e=>setScenario(v=>({...v,name:e.target.value}))}/></label>
     <div className="forecast-form-row"><label>Type<select value={scenario.scenarioType} onChange={e=>setScenario(v=>({...v,scenarioType:e.target.value}))}>{["baseline","upside","downside","custom"].map(x=><option key={x}>{x}</option>)}</select></label><label>Horizon days<input type="number" min="7" max="365" value={scenario.horizonDays} onChange={e=>setScenario(v=>({...v,horizonDays:e.target.value}))}/></label></div>
     <div className="forecast-form-row"><label>Inflow multiplier<input type="number" min="0" max="3" step="0.05" value={scenario.inflowMultiplier} onChange={e=>setScenario(v=>({...v,inflowMultiplier:e.target.value}))}/></label><label>Outflow multiplier<input type="number" min="0" max="3" step="0.05" value={scenario.outflowMultiplier} onChange={e=>setScenario(v=>({...v,outflowMultiplier:e.target.value}))}/></label></div>
     <label className="forecast-check"><input type="checkbox" checked={scenario.applyConfidenceWeighting} onChange={e=>setScenario(v=>({...v,applyConfidenceWeighting:e.target.checked}))}/> Apply confidence weighting to planned flows</label>
     <button className="primary" disabled={busy}>Save scenario</button>
    </form>:<p className="forecast-empty">Your role is read-only for scenario management.</p>}
   </article>
   <article className="forecast-panel">
    <div className="forecast-panel-title"><TrendingDown size={16}/><div><h3>Generate forecast</h3><p>Use the latest eligible snapshot and scenario.</p></div></div>
    {canRun?<form className="forecast-form" onSubmit={generate}>
     <label>Bank account<select required value={runInput.accountId} onChange={e=>setRunInput(v=>({...v,accountId:e.target.value}))}>{accounts.map(a=><option key={a._id} value={a._id}>{a.accountName} · {a.currency}</option>)}</select></label>
     <label>Scenario<select required value={runInput.scenarioId} onChange={e=>setRunInput(v=>({...v,scenarioId:e.target.value}))}>{scenarios.map(s=><option key={s._id} value={s._id}>{s.name} · {s.horizonDays} days</option>)}</select></label>
     <button className="primary" disabled={busy||!accounts.length||!scenarios.length}>Generate forecast run</button>
    </form>:<p className="forecast-empty">Your role cannot generate forecast runs.</p>}
   </article>
  </div>
  <div className="forecast-panel forecast-results">
   <div className="forecast-list-heading"><div><p className="eyebrow">EXPLAINABLE OUTPUT</p><h3>Latest forecast runs</h3></div><button className="secondary" onClick={()=>void load()} disabled={loading}><RefreshCw size={13}/>{loading?"Refreshing…":"Refresh"}</button></div>
   {selectedRun&&<div className="forecast-summary">
    <div><span>Starting balance</span><strong>{selectedRun.currency} {selectedRun.startingBalance}</strong></div>
    <div><span>Ending balance</span><strong>{selectedRun.currency} {selectedRun.endingBalance}</strong></div>
    <div><span>Lowest balance</span><strong>{selectedRun.currency} {selectedRun.lowestBalance}</strong></div>
    <div><span>Shortfall days</span><strong>{selectedRun.shortfallDays}</strong></div>
   </div>}
   {runs.length?<div className="forecast-run-list">{runs.map(run=><button className={"forecast-run "+(selectedRun?._id===run._id?"selected":"")} key={run._id} onClick={async()=>{try{const result=await request<{data:ForecastRun}>("/treasury/forecast-runs/"+run._id);setSelectedRun(result.data);}catch(e){setError(e instanceof Error?e.message:"Unable to load forecast details.");}}}>
    <span><strong>{typeof run.scenarioId==="object"?run.scenarioId.name:"Scenario"} · {typeof run.bankAccountId==="object"?run.bankAccountId.accountName:"Bank account"}</strong><small>{dateText(run.generatedAt)} · {run.horizonDays} days</small></span>
    <span><strong>{run.currency} {run.endingBalance}</strong><small>{run.shortfallDays} shortfall day(s)</small></span>
   </button>)}</div>:<p className="forecast-empty">No forecast runs yet. Record a snapshot, add cash flows and save a scenario to begin.</p>}
   {selectedRun&&<div className="forecast-points"><h4>Daily projection</h4><div className="table-wrap"><table><thead><tr><th>Date</th><th>Opening</th><th>Inflows</th><th>Outflows</th><th>Closing</th></tr></thead><tbody>{selectedRun.points.map(point=><tr key={point.date}><td>{new Date(point.date).toLocaleDateString()}</td><td>{point.openingBalance}</td><td className="positive">{point.inflows}</td><td className="negative">{point.outflows}</td><td><strong>{point.closingBalance}</strong></td></tr>)}</tbody></table></div></div>}
  </div>
  <p className="forecast-footnote">Forecast output is scenario math, not a prediction. It uses the latest cash snapshot on or before the as-of date, transactions after that snapshot, and planned/confirmed cash flows within the scenario horizon. Review source quality and assumptions before making decisions.</p>
 </section>;
}
