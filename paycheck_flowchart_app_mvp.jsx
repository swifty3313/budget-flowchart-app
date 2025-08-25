import React, { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { RefreshCw, Download } from "lucide-react";

// --- Utility helpers ---
const fmt = (n:number) => n.toLocaleString(undefined,{style:"currency", currency:"USD"});

// Line between two points
const Edge: React.FC<{from:[number,number], to:[number,number], label?:string}> = ({from,to,label}) => {
  const midX = (from[0]+to[0])/2; const midY = (from[1]+to[1])/2;
  return (
    <g>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
        </marker>
      </defs>
      <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke="#475569" strokeWidth={2} markerEnd="url(#arrow)" />
      {label && (
        <rect x={midX-60} y={midY-14} width={120} height={22} rx={8} fill="#f1f5f9" stroke="#94a3b8" />
      )}
      {label && (
        <text x={midX} y={midY+2} textAnchor="middle" fontSize={12} fill="#0f172a">{label}</text>
      )}
    </g>
  );
};

const Node: React.FC<{x:number,y:number,title:string,subtitle?:string,accent?:string}> = ({x,y,title,subtitle,accent="#e2e8f0"}) => (
  <foreignObject x={x-120} y={y-40} width={240} height={80}>
    <div className="rounded-2xl shadow p-3 border" style={{background:accent}}>
      <div className="text-sm font-semibold text-slate-800">{title}</div>
      {subtitle && <div className="text-xs text-slate-700">{subtitle}</div>}
    </div>
  </foreignObject>
);

export default function App(){
  // --- Inputs ---
  const [paycheck, setPaycheck] = useState<number>(2625);
  const [billsTargetMonthly, setBillsTargetMonthly] = useState<number>(3125);
  const [billsFundedMTD, setBillsFundedMTD] = useState<number>(0);
  const [youAllow, setYouAllow] = useState<number>(200);
  const [partnerAllow, setPartnerAllow] = useState<number>(200);
  const [youSave, setYouSave] = useState<number>(250);
  const [partnerSave, setPartnerSave] = useState<number>(250);
  const [helocMin, setHelocMin] = useState<number>(35);
  const [helocBalance, setHelocBalance] = useState<number>(4400);

  // Percentages on remainder
  const [pctFlex, setPctFlex] = useState<number>(45);
  const [pctEmerg, setPctEmerg] = useState<number>(10);
  const [pctInvest, setPctInvest] = useState<number>(25);
  const [pctTravel, setPctTravel] = useState<number>(15);
  const [pctHeloc, setPctHeloc] = useState<number>(5);

  const sumPct = pctFlex+pctEmerg+pctInvest+pctTravel+pctHeloc;

  const calc = useMemo(()=>{
    // 1) Fixed skeleton this check
    const billsRemaining = Math.max(0, billsTargetMonthly - billsFundedMTD);
    // Offer a proportional weekly target: we fund as much as possible up to remaining
    let toBills = Math.min(paycheck, billsRemaining);
    const toYouAllow = Math.min(youAllow, Math.max(0, paycheck - toBills));
    const toPartnerAllow = Math.min(partnerAllow, Math.max(0, paycheck - toBills - toYouAllow));
    const toYouSave = Math.min(youSave, Math.max(0, paycheck - toBills - toYouAllow - toPartnerAllow));
    const toPartnerSave = Math.min(partnerSave, Math.max(0, paycheck - toBills - toYouAllow - toPartnerAllow - toYouSave));

    const fixed = toBills + toYouAllow + toPartnerAllow + toYouSave + toPartnerSave;
    let remainder = Math.max(0, paycheck - fixed);

    // 2) Percentage engine on remainder
    const pctScale = sumPct>0 ? 100/sumPct : 1; // normalize if user tweaks
    const rFlex   = remainder * (pctFlex*pctScale/100);
    const rEmerg  = remainder * (pctEmerg*pctScale/100);
    const rInvest = remainder * (pctInvest*pctScale/100);
    const rTravel = remainder * (pctTravel*pctScale/100);
    const rHelocP = remainder * (pctHeloc*pctScale/100);
    const rHeloc  = helocBalance>0 ? Math.max(helocMin, rHelocP) : 0;

    // Adjust if heloc min pushes us over remainder (rare). Pull from Flex first.
    let adjFlex = rFlex; let adjEmerg = rEmerg; let adjInvest = rInvest; let adjTravel = rTravel; let adjHeloc = Math.min(rHeloc, remainder);
    const totalVar = adjFlex+adjEmerg+adjInvest+adjTravel+adjHeloc;
    if(totalVar>remainder){
      const over = totalVar - remainder;
      const pull = Math.min(over, adjFlex);
      adjFlex -= pull;
    }

    return { toBills, toYouAllow, toPartnerAllow, toYouSave, toPartnerSave, remainder, adjFlex, adjEmerg, adjInvest, adjTravel, adjHeloc };
  }, [paycheck,billsTargetMonthly,billsFundedMTD,youAllow,partnerAllow,youSave,partnerSave,helocMin,helocBalance,pctFlex,pctEmerg,pctInvest,pctTravel,pctHeloc,sumPct]);

  const exportCSV = () => {
    const rows = [
      ["paycheck","to_bills","you_allow","partner_allow","you_personal_save","partner_personal_save","flex","emergency","invest","travel","heloc"],
      [paycheck, calc.toBills, calc.toYouAllow, calc.toPartnerAllow, calc.toYouSave, calc.toPartnerSave, calc.adjFlex, calc.adjEmerg, calc.adjInvest, calc.adjTravel, calc.adjHeloc]
    ];
    const csv = rows.map(r=>r.join(",")).join("\n");
    const blob = new Blob([csv], {type:"text/csv"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "allocation.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Paycheck Flowchart Router (MVP)</h1>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="col-span-1">
          <CardContent className="space-y-3 p-4">
            <div className="text-lg font-semibold">Inputs</div>
            <label className="text-sm">Paycheck Amount</label>
            <Input type="number" value={paycheck} onChange={e=>setPaycheck(parseFloat(e.target.value||"0"))} />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm">Bills Target (Monthly)</label>
                <Input type="number" value={billsTargetMonthly} onChange={e=>setBillsTargetMonthly(parseFloat(e.target.value||"0"))} />
              </div>
              <div>
                <label className="text-sm">Bills Funded MTD</label>
                <Input type="number" value={billsFundedMTD} onChange={e=>setBillsFundedMTD(parseFloat(e.target.value||"0"))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm">Your Allow / check</label>
                <Input type="number" value={youAllow} onChange={e=>setYouAllow(parseFloat(e.target.value||"0"))} />
              </div>
              <div>
                <label className="text-sm">Partner Allow / check</label>
                <Input type="number" value={partnerAllow} onChange={e=>setPartnerAllow(parseFloat(e.target.value||"0"))} />
              </div>
              <div>
                <label className="text-sm">Your Personal Save / check</label>
                <Input type="number" value={youSave} onChange={e=>setYouSave(parseFloat(e.target.value||"0"))} />
              </div>
              <div>
                <label className="text-sm">Partner Personal Save / check</label>
                <Input type="number" value={partnerSave} onChange={e=>setPartnerSave(parseFloat(e.target.value||"0"))} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-sm">HELOC Min</label>
                <Input type="number" value={helocMin} onChange={e=>setHelocMin(parseFloat(e.target.value||"0"))} />
              </div>
              <div>
                <label className="text-sm">HELOC Balance</label>
                <Input type="number" value={helocBalance} onChange={e=>setHelocBalance(parseFloat(e.target.value||"0"))} />
              </div>
              <div>
                <label className="text-sm">% Sum ({sumPct}%)</label>
                <Input value={`${sumPct}%`} readOnly />
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-sm">Flex % ({pctFlex}%)</div>
              <Slider value={[pctFlex]} onValueChange={([v])=>setPctFlex(v)} min={0} max={100} step={1} />
            </div>
            <div className="space-y-1">
              <div className="text-sm">Emergency % ({pctEmerg}%)</div>
              <Slider value={[pctEmerg]} onValueChange={([v])=>setPctEmerg(v)} min={0} max={100} step={1} />
            </div>
            <div className="space-y-1">
              <div className="text-sm">Invest % ({pctInvest}%)</div>
              <Slider value={[pctInvest]} onValueChange={([v])=>setPctInvest(v)} min={0} max={100} step={1} />
            </div>
            <div className="space-y-1">
              <div className="text-sm">Travel % ({pctTravel}%)</div>
              <Slider value={[pctTravel]} onValueChange={([v])=>setPctTravel(v)} min={0} max={100} step={1} />
            </div>
            <div className="space-y-1">
              <div className="text-sm">HELOC % ({pctHeloc}%)</div>
              <Slider value={[pctHeloc]} onValueChange={([v])=>setPctHeloc(v)} min={0} max={100} step={1} />
            </div>
            <div className="flex gap-2">
              <Button onClick={()=>window.location.reload()} variant="secondary"><RefreshCw className="w-4 h-4 mr-1"/>Reset</Button>
              <Button onClick={exportCSV}><Download className="w-4 h-4 mr-1"/>Export CSV</Button>
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-2">
          <CardContent className="p-4">
            <svg viewBox="0 0 1000 600" className="w-full h-[600px]">
              {/* Nodes */}
              <Node x={500} y={60} title={`Paycheck`} subtitle={fmt(paycheck)} accent="#cfe8ff"/>

              {/* Skeleton */}
              <Node x={180} y={170} title="PEFCU Bills Hub" subtitle={`Bills this check: ${fmt(calc.toBills)}`} accent="#ffd6d6"/>
              <Node x={430} y={170} title="Your Allowance" subtitle={fmt(calc.toYouAllow)} accent="#ffe9c6"/>
              <Node x={680} y={170} title="Partner Allowance" subtitle={fmt(calc.toPartnerAllow)} accent="#ffe9c6"/>
              <Node x={350} y={260} title="Your Personal Savings" subtitle={fmt(calc.toYouSave)} accent="#e6ffd6"/>
              <Node x={610} y={260} title="Partner Personal Savings" subtitle={fmt(calc.toPartnerSave)} accent="#e6ffd6"/>

              {/* Engine */}
              <Node x={220} y={390} title="SoFi HYSA (Emergency)" subtitle={fmt(calc.adjEmerg)} accent="#d5f5e3"/>
              <Node x={500} y={390} title="Invest (Fidelity → WeBull)" subtitle={fmt(calc.adjInvest)} accent="#d6eaf8"/>
              <Node x={780} y={390} title="SoFi Travel Vault" subtitle={fmt(calc.adjTravel)} accent="#f9e79f"/>
              <Node x={500} y={520} title="SoFi Joint Checking (Flex)" subtitle={fmt(calc.adjFlex)} accent="#f5cba7"/>
              <Node x={840} y={520} title="PEFCU HELOC" subtitle={fmt(calc.adjHeloc)} accent="#f0e1ff"/>

              {/* Edges */}
              <Edge from={[500,90]} to={[180,150]} label={fmt(calc.toBills)} />
              <Edge from={[500,90]} to={[430,150]} label={fmt(calc.toYouAllow)} />
              <Edge from={[500,90]} to={[680,150]} label={fmt(calc.toPartnerAllow)} />
              <Edge from={[500,90]} to={[350,240]} label={fmt(calc.toYouSave)} />
              <Edge from={[500,90]} to={[610,240]} label={fmt(calc.toPartnerSave)} />

              <Edge from={[500,90]} to={[220,370]} label={fmt(calc.adjEmerg)} />
              <Edge from={[500,90]} to={[500,370]} label={fmt(calc.adjInvest)} />
              <Edge from={[500,90]} to={[780,370]} label={fmt(calc.adjTravel)} />
              <Edge from={[500,90]} to={[500,500]} label={fmt(calc.adjFlex)} />
              <Edge from={[500,90]} to={[840,500]} label={fmt(calc.adjHeloc)} />
            </svg>
            <div className="text-sm text-slate-600 mt-2">
              * Remainder after fixed skeleton is split by normalized percentages. HELOC gets at least the minimum if balance &gt; 0.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
