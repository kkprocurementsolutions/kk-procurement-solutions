import { Workbook, SpreadsheetFile } from "@oai/artifact-tool";
import { writeFile, mkdir, rm } from "node:fs/promises";

const release = "Version 1.0.0  •  December 10, 2026";
const navy = "#10284B", blue = "#1265A8", muted = "#475569";
const money = '#,##0.00;[Red](#,##0.00);0.00';
const pct = '0.0%';
const first = 6;
const col = n => n < 26 ? String.fromCharCode(65+n) : "A" + col(n-26);
const seq = (count, fn) => Array.from({ length:count }, (_, i) => fn(first+i,i));
function grid(w, name, title, note, heads, widths=[]) {
  const s = w.worksheets.add(name);
  s.showGridLines = false;
  const end = col(heads.length-1);
  s.getRange(`A1:${end}6`).format.font = { name:"Arial", size:10, color:navy };
  s.getRange("A1").values = [["KK PROCUREMENT SOLUTIONS"]];
  s.getRange("A1").format.font = { name:"Arial", size:10, bold:true, color:blue };
  s.getRange("A2").values = [[title]];
  s.getRange("A2").format.font = { name:"Arial",size:16,bold:true,color:navy };
  s.getRange("A3").values = [[note]];
  s.getRange("A3").format.font = { name:"Arial", size:10, color:muted };
  s.getRange(`A5:${end}5`).values = [heads];
  s.getRange(`A5:${end}5`).format = { fill:navy, font:{name:"Arial",size:10,bold:true,color:"#FFFFFF"}, rowHeight:25, verticalAlignment:"center" };
  heads.forEach((_,i) => s.getRange(`${col(i)}:${col(i)}`).format.columnWidth = widths[i] ?? 17);
  return s;
}
function inputs(s, rows, cols, examples=[], formats={}) {
  const region = s.getRange(`A6:${col(cols-1)}${5+rows}`);
  region.format = { fill:"#FFF4DB", font:{name:"Arial",size:10,color:"#163B6B"}, rowHeight:18 };
  if (examples.length) s.getRange(`A6:${col(cols-1)}${5+examples.length}`).values = examples.map(row => Array.from({length:cols},(_,i)=>row[i]??null));
  Object.entries(formats).forEach(([c,f]) => s.getRange(`${c}6:${c}${5+rows}`).setNumberFormat(f));
  s.freezePanes.freezeRows(5);
}
function formulas(s,start,rows, formats={}) {
  const r = s.getRange(`${col(start)}6:${col(start+rows[0].length-1)}${5+rows.length}`);
  r.formulas = rows;
  r.format = { fill:"#EAF2F9",font:{name:"Arial",size:10,color:navy},rowHeight:18 };
  Object.entries(formats).forEach(([c,f]) => s.getRange(`${c}6:${c}${5+rows.length}`).setNumberFormat(f));
}
function validation(s, ref, values) { s.getRange(ref).dataValidation.assign({rule:{type:"list",values},inCellDropDown:true,ignoreBlanks:true,errorAlert:{style:"stop",show:true,title:"Choose a listed value"}}); }
function warnings(s, ref, expression) {
  s.getRange(ref).conditionalFormats.addCustom(expression, {fill:"#FDE2E2",font:{color:"#9B2226",bold:true}});
}
function chart(s, type, ref, title, start, end, axis) {
  const c = s.charts.add(type, s.getRange(ref));
  c.title = title; c.titleTextStyle.typeface = "Arial";
  c.setPosition(start,end);
  c.xAxis = {axisType:"textAxis",textStyle:{typeface:"Arial",fontSize:10}};
  c.yAxis = {numberFormatCode:axis,numberFormatSourceLinked:false};
  const colors = ["#1265A8","#1C9B8B","#C77B26","#6B63A8"];
  c.series.items.forEach((series,i)=>{series.fill=colors[i%colors.length];});
  c.hasLegend = c.series.items.length > 1;
}
const guide = {
  "rfq-supplier-comparison": {
    title:"RFQ & Supplier Comparison Pro",
    steps:[
      ["1. Define the request","Complete RFQ Details and enter up to 24 unique SKUs with a common evaluation quantity. Share those details with bidders."],
      ["2. Register bidders","Use the fixed S01–S10 IDs. Record contacts, payment days, qualification and evaluation ratings in Suppliers."],
      ["3. Capture offers","Enter one row for each supplier, SKU and quantity break. Use a single currency. Enter landed adders as totals for the required quantity."],
      ["4. Normalize tiers","For each supplier and SKU, mark exactly one applicable tier Yes. Keep other tiers as a price-break record. Rows outside the requested quantity are flagged."],
      ["5. Set the rules","Name and weight the three qualitative factors and landed cost. Rate each supplier 0–100 using the same rubric. Record rationale in Suppliers."],
      ["6. Review the award","A supplier must be qualified and cover every SKU exactly once. Cost score = lowest eligible basket / bidder basket × 100. The highest weighted score leads. Resolve ties manually."]
    ]
  },
  "procurement-savings-tracker": {
    title:"Procurement Savings Tracker Pro",
    steps:[
      ["1. Set reporting controls","Enter the reporting year and realized savings target. Use the same reporting currency and baseline policy throughout."],
      ["2. Log projects","Assign a unique project ID, owner, category and supplier. Enter approved baselines, negotiated price, annual volume, probability and implementation date as applicable."],
      ["3. Define the benefit","Price reduction annualized = (baseline − negotiated) × annual units. Probability-weighted pipeline covers non-live price reductions only."],
      ["4. Record audited volumes","Enter actual units by project and calendar month for implemented projects. Report verified units at post-implementation prices only. Keep one row per project and month."],
      ["5. Separate avoidance","For an Avoidance project, the baseline is a documented proposed price. Avoidance is logged in its own monthly stream and excluded from realized savings and target attainment."],
      ["6. Tie out management totals","Compare monthly and supplier summaries. Enter supplier names in Supplier Report to report each supplier. Check exceptions before exporting your annual results."]
    ]
  },
  "advanced-landed-cost-calculator": {
    title:"Advanced Landed Cost Calculator Pro",
    steps:[
      ["1. Set the model","Use one reporting currency. Enter stress changes in percentage points as percentages, for example -5% and +10%."],
      ["2. Enter scenarios","Use the same SKU scope and annual quantities for each strategy you compare. Enter one row per strategy, supplier and SKU."],
      ["3. Convert quoted cost","FX is reporting currency per unit of supplier currency. Factory unit price and tooling are in supplier currency. Enter freight, insurance, customs and other charges in reporting currency per order."],
      ["4. Enter duty assumptions","Enter the duty rate and assessed customs value in reporting currency per order. Use a zero rate when applicable. Validate the customs basis and applicable duties with a customs professional."],
      ["5. Spread tooling","Divide converted tooling by expected lifetime units. Annual projected cost uses modeled unit landed cost multiplied by the annual volume and assumes consistent shipment economics."],
      ["6. Compare sensitivities","Dashboard totals use the listed scenario labels. Stress costs vary the entered ad valorem rate, with a floor of 0%. Taxes, valuation rules and special duties require separate validation."]
    ]
  }
};
function notes(w,key, demo) {
  const p = guide[key];
  const s = grid(w,"Start Here",p.title,`${release}  •  ${demo?"Fictional example data":"Clean customer edition"}`,["Step","Instructions"],[26,105]);
  s.getRange("A6:B14").values = [...p.steps,["Color legend","Amber cells are editable. Light blue cells contain formulas. Review red flags before relying on results."],["Compatibility","Designed for modern desktop Microsoft Excel (.xlsx). Automatic calculation should be enabled. No macros, live rates or external links."],["Support","contact@kk-procurement-solutions.com"]];
  s.getRange("A6:B14").format = {wrapText:true,rowHeight:43,verticalAlignment:"center",font:{name:"Arial",size:10,color:navy}};
  s.getRange("A6:A14").format.font = {name:"Arial",size:10,bold:true,color:navy};
}
function rfq(w,demo) {
  const d = grid(w,"Dashboard","Supplier award review","Comparable landed basket • eligible suppliers only",["Supplier ID","Supplier","Basket cost","SKU coverage","Terms · days","Status","Award score"],[14,22,15,14,14,19,14]);
  const q = grid(w,"Quotes","Supplier quote and price breaks","Add alternate tiers on separate rows. Enter all adders in the common reporting currency.",["Supplier ID","SKU","Min tier qty","Max tier qty","Unit price","Freight","Duty rate","Tooling","Other","Use tier?","Required qty","Order cost","Input check"],[14,16,14,14,14,14,14,14,14,14,14,16,25]);
  const sku = grid(w,"RFQ Scope","RFQ SKU schedule","List unique SKUs and a single comparable demand quantity per SKU.",["SKU","Description","Quantity","UOM","Specification","Destination"],[16,25,14,14,31,26]);
  const suppliers = grid(w,"Suppliers","Supplier register and evaluation","Rate criteria 0–100. Choose Yes under Qualified only after completing diligence.",["Supplier ID","Supplier","Contact","Region","Payment days","Qualified?","Criterion 1","Criterion 2","Criterion 3","Rationale"],[14,24,26,16,16,16,14,14,14,34]);
  const criteria = grid(w,"Criteria","Configurable scoring criteria","Positive weights must total 100%. Enter zero for unused criteria.",["Criterion","Weight"],[25,17]);
  const header = grid(w,"RFQ Details","Request for quotation","Copy this worksheet and RFQ Scope when preparing your supplier request.",["Field","Buyer instructions"],[25,85]);
  header.getRange("A6:A13").values = ["RFQ reference","Buyer / contact","Due date","Reporting currency","Ship-to","Commercial terms","Quality documentation","Quote validity"].map(x=>[x]);
  header.getRange("B6:B13").format.fill="#FFF4DB";
  if(demo) header.getRange("B6:B13").values=[["DEMO-RFQ-014"],["Fictional Cedar Works"],["2026-12-21"],["USD"],["Midwest consolidation warehouse"],["State Incoterm and payment days"],["Include material certificate availability"],["60 days"]];
  inputs(sku,24,6,demo?[["PT-100","Mounting plate",1500,"ea","Powder-coated steel","Dock A"],["PT-210","Spacer",3000,"ea","7075 aluminum","Dock A"]]:[]);
  const ids = seq(10,(_,i)=>`S${String(i+1).padStart(2,"0")}`);
  const bidders = [["Alder Forge","Fictional contact","US",30,"Yes",92,78,85,"Strong process controls"],["Juniper Tool","Fictional contact","MX",45,"Yes",86,92,91,"Short replenishment cycle"],["Cobalt Fabrication","Fictional contact","CA",60,"Yes",72,82,74,"New qualification"]];
  inputs(suppliers,10,10,ids.map((id,i)=>[id,...(demo?bidders[i]??[]:[])]));
  suppliers.getRange("A6:A15").format.fill="#EAF2F9";
  validation(suppliers,"F6:F15",["Yes","No"]);
  inputs(criteria,4,2,[["Landed cost",.55],["Quality",.2],["Lead time",.15],["Continuity",.1]],{B:pct});
  const samples = ids.slice(0,3).flatMap((id,i)=>[
    [id,"PT-100",1000,2499,[7.30,7.02,7.65][i],140+i*90,i*.02,280,45,"Yes"],
    [id,"PT-100",2500,99999,6.8+i*.14,190,i*.02,280,45,"No"],
    [id,"PT-210",2000,99999,[2.15,2.26,2.11][i],140,i*.015,80,30,"Yes"]
  ]);
  inputs(q,300,10,demo?samples:[],{E:money,F:money,G:pct,H:money,I:money});
  validation(q,"A6:A305",ids); validation(q,"J6:J305",["Yes","No"]);
  const sr="'RFQ Scope'!$A$6:$A$29", qs="Quotes!$B$6:$B$305", qi="Quotes!$A$6:$A$305", use="Quotes!$J$6:$J$305", ok="Quotes!$M$6:$M$305";
  formulas(q,10,seq(300,r=>[
    `=IFERROR(IF(B${r}="","",IF(COUNTIF(${sr},B${r})=1,VLOOKUP(B${r},'RFQ Scope'!$A$6:$C$29,3,FALSE),"")),"")`,
    `=IF(M${r}="Ready",K${r}*E${r}*(1+G${r})+F${r}+H${r}+I${r},"")`,
    `=IFERROR(IF(COUNTA(A${r}:J${r})=0,"",IF(OR(COUNTIF(Suppliers!$A$6:$A$15,A${r})<>1,NOT(ISNUMBER(K${r})),K${r}<=0,COUNT(C${r}:I${r})<>7,MIN(C${r}:I${r})<0,C${r}>D${r},E${r}<=0,AND(J${r}<>"Yes",J${r}<>"No")),"Check inputs",IF(J${r}="No","Alternate tier",IF(OR(K${r}<C${r},K${r}>D${r}),"Outside tier",IF(COUNTIFS($A$6:$A$305,A${r},$B$6:$B$305,B${r},$J$6:$J$305,"Yes")<>1,"Duplicate tier","Ready"))))),"Check inputs")`
  ]),{L:money});
  warnings(q,"M6:M305",'AND(M6<>"",M6<>"Ready",M6<>"Alternate tier")');
  suppliers.getRange("G5:I5").formulas=[["=Criteria!A7","=Criteria!A8","=Criteria!A9"]];
  const wts="Criteria!$B$6:$B$9";
  formulas(d,0,seq(10,r=>[
    `=Suppliers!A${r}`,
    `=IF(Suppliers!B${r}="","",Suppliers!B${r})`,
    `=IF(F${r}="Eligible",SUMIFS(Quotes!$L$6:$L$305,${qi},A${r},${use},"Yes",${ok},"Ready"),"")`,
    `=IF(B${r}="","",COUNTIFS(${qi},A${r},${ok},"Ready"))`,
    `=IF(OR(B${r}="",Suppliers!E${r}=""),"",Suppliers!E${r})`,
    `=IFERROR(IF(B${r}="","",IF(AND(Suppliers!F${r}="Yes",D${r}>0,D${r}=COUNTA(${sr}),D${r}=COUNTIFS(${qi},A${r},${use},"Yes"),ISNUMBER(E${r}),E${r}>=0,COUNT(Suppliers!G${r}:I${r})=3,MIN(Suppliers!G${r}:I${r})>=0,MAX(Suppliers!G${r}:I${r})<=100,COUNT(${wts})=4,MIN(${wts})>=0,ABS(SUM(${wts})-1)<0.000001),"Eligible","Review")),"Review")`,
    `=IF(F${r}="Eligible",ROUND(100*MIN($C$6:$C$15)/C${r}*Criteria!$B$6+Suppliers!G${r}*Criteria!$B$7+Suppliers!H${r}*Criteria!$B$8+Suppliers!I${r}*Criteria!$B$9,2),"")`
  ]),{C:money,G:"0.00"});
  d.getRange("A18").values=[["Award candidate"]];
  d.getRange("B18").formulas=[['=IF(COUNT(G6:G15)=0,"No eligible supplier",IF(COUNTIF(G6:G15,MAX(G6:G15))>1,"Tie: review required",INDEX(B6:B15,MATCH(MAX(G6:G15),G6:G15,0))))']];
  d.getRange("A18:D18").format = {fill:navy,font:{name:"Arial",size:11,bold:true,color:"#FFFFFF"},rowHeight:23};
  warnings(d,"F6:F15",'F6="Review"');
  d.getRange("I5:J5").values=[["Bidder","Score"]];
  d.getRange("I6:J15").formulas=seq(10,r=>[`=IF(B${r}="","",B${r})`,`=IF(G${r}="","",G${r})`]);
  chart(d,"bar","I5:J15","Weighted award score","A21","H39","0");
}
function savings(w,demo) {
  const d=grid(w,"Dashboard","Annual savings performance","Reporting year from Controls • savings and avoidance shown separately",["Month","Realized savings","Target","Cost avoidance"],[29,22,21,23]);
  const summary=grid(w,"Supplier Report","Annual supplier contribution","Enter each supplier once. Results follow the reporting year in Controls.",["Supplier","Realized savings","Cost avoidance","Live run rate"],[27,23,23,23]);
  const settings=grid(w,"Controls","Savings reporting controls","The annual target applies to realized savings. Target is spread evenly across 12 months.",["Reporting year","Annual target"],[20,19]);
  inputs(settings,1,2,[[2026,demo?7000:null]],{B:money});
  const p=grid(w,"Projects","Procurement project pipeline","One ID per initiative. Negative deltas are retained. Enter an Excel date when the project goes live.",["Project ID","Initiative","Owner","Category","Supplier","Benefit type","Baseline / unit","New / unit","Annual units","Status","Probability","Live date","Unit delta","Annualized","Weighted pipeline","Input check"],[14,26,20,20,22,18,17,16,16,16,16,16,16,18,19,23]);
  const a=grid(w,"Monthly Actuals","Verified monthly purchase volumes","Use reporting months 1–12. The implementation month should include verified post-go-live purchases only.",["Project ID","Year","Month","Verified units","Supplier","Realized savings","Cost avoidance","Input check"],[15,13,13,17,24,23,23,25]);
  const excelDate=(y,m,d)=>Math.round((Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/86400000);
  inputs(p,150,12,demo?[
    ["P-101","Carton bid reset","Jules Finch","Packaging","Alder Carton","Reduction",2.55,2.10,18000,"Live",1,excelDate(2026,1,15)],
    ["P-102","Motor quote revision","Rene Vale","Components","Bayline Motion","Avoidance",16.10,14.80,2400,"Live",1,excelDate(2026,3,1)],
    ["P-103","Tool steel negotiation","Jules Finch","Metals","Cedar Metals","Reduction",9.70,8.95,4000,"Negotiating",.65,null],
    ["P-104","Label spec consolidation","Rene Vale","Packaging","Alder Carton","Reduction",.84,.91,40000,"Live",1,excelDate(2026,4,1)]
  ]:[],{G:money,H:money,K:pct,L:"yyyy-mm-dd"});
  validation(p,"F6:F155",["Reduction","Avoidance"]);
  validation(p,"J6:J155",["Idea","Negotiating","Approved","Live","Closed"]);
  formulas(p,12,seq(150,r=>[
    `=IF(P${r}="Ready",G${r}-H${r},"")`,
    `=IF(AND(P${r}="Ready",F${r}="Reduction"),M${r}*I${r},"")`,
    `=IF(AND(ISNUMBER(N${r}),J${r}<>"Live",J${r}<>"Closed"),N${r}*K${r},"")`,
    `=IFERROR(IF(COUNTA(A${r}:L${r})=0,"",IF(OR(COUNTBLANK(A${r}:F${r})>0,COUNTIF($A$6:$A$155,A${r})<>1,AND(F${r}<>"Reduction",F${r}<>"Avoidance"),COUNT(G${r}:I${r})<>3,MIN(G${r}:I${r})<0,NOT(ISNUMBER(K${r})),K${r}<0,K${r}>1,AND(J${r}<>"Idea",J${r}<>"Negotiating",J${r}<>"Approved",J${r}<>"Live",J${r}<>"Closed"),AND(OR(J${r}="Live",J${r}="Closed"),OR(NOT(ISNUMBER(L${r})),L${r}<1))),"Review project","Ready")),"Review project")`
  ]),{M:money,N:money,O:money});
  const sample = Array.from({length:12},(_,i)=>["P-101",2026,i+1,[450,1200,1450,1500,1510,1400,1550,1640,1720,1600,1650,1730][i]]);
  sample.push(["P-102",2026,3,260],["P-102",2026,4,320],["P-104",2026,4,3800],["P-104",2026,5,3600]);
  inputs(a,360,4,demo?sample:[]);
  const projects="Projects!$A$6:$P$155";
  const v=(r,index)=>`VLOOKUP(A${r},${projects},${index},FALSE)`;
  formulas(a,4,seq(360,r=>[
    `=IF(H${r}="Ready",${v(r,5)},"")`,
    `=IF(H${r}="Ready",IF(${v(r,6)}="Reduction",D${r}*${v(r,13)},0),"")`,
    `=IF(H${r}="Ready",IF(${v(r,6)}="Avoidance",D${r}*${v(r,13)},0),"")`,
    `=IFERROR(IF(COUNTA(A${r}:D${r})=0,"",IF(OR(A${r}="",COUNT(B${r}:D${r})<>3,B${r}<1901,B${r}>9998,B${r}<>INT(B${r}),C${r}<1,C${r}>12,C${r}<>INT(C${r}),D${r}<0,COUNTIFS($A$6:$A$365,A${r},$B$6:$B$365,B${r},$C$6:$C$365,C${r})<>1),"Review rows",IF(OR(${v(r,16)}<>"Ready",AND(${v(r,10)}<>"Live",${v(r,10)}<>"Closed"),DATE(B${r},C${r}+1,1)<=${v(r,12)}),"Review project/date","Ready"))),"Unknown project")`
  ]),{F:money,G:money});
  warnings(p,"P6:P155",'P6="Review project"');
  warnings(a,"H6:H365",'AND(H6<>"",H6<>"Ready")');
  const actual = c=>`'Monthly Actuals'!$${c}$6:$${c}$365`;
  d.getRange("A6:A17").values=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map(m=>[m]);
  formulas(d,1,seq(12,(_,i)=>[
    `=SUMIFS(${actual("F")},${actual("B")},Controls!$A$6,${actual("C")},${i+1})`,
    '=IF(Controls!$B$6="","",Controls!$B$6/12)',
    `=SUMIFS(${actual("G")},${actual("B")},Controls!$A$6,${actual("C")},${i+1})`
  ]),{B:money,C:money,D:money});
  d.getRange("A19:A25").values=[["Annual total"],["Realized vs target"],["Target attainment"],["Live annualized run rate"],["Weighted open pipeline"],["Project exceptions"],["Actuals exceptions"]];
  d.getRange("B19:D19").formulas=[["=SUM(B6:B17)",'=IF(Controls!B6="","",SUM(C6:C17))',"=SUM(D6:D17)"]];
  d.getRange("B20:B25").formulas=[
    ['=IF(C19="","",B19-C19)'],['=IF(N(C19)>0,B19/C19,"")'],
    ['=SUMIFS(Projects!N6:N155,Projects!J6:J155,"Live",Projects!L6:L155,"<"&DATE(Controls!A6+1,1,1))'],
    ["=SUM(Projects!O6:O155)"],['=COUNTIF(Projects!P6:P155,"Review project")'],[`=COUNTIF(${actual("H")},"Review*")+COUNTIF(${actual("H")},"Unknown project")`]
  ];
  d.getRange("B19:D20").setNumberFormat(money);
  d.getRange("B21").setNumberFormat(pct); d.getRange("B22:B23").setNumberFormat(money);
  d.getRange("A19:D19").format.fill="#CFE4F4";
  chart(d,"line","A5:C17","Monthly savings vs target","F5","N24","#,##0");
  inputs(summary,40,1,demo?[["Alder Carton"],["Bayline Motion"],["Cedar Metals"]]:[]);
  formulas(summary,1,seq(40,r=>[
    `=IF(A${r}="","",SUMIFS(${actual("F")},${actual("B")},Controls!$A$6,${actual("E")},A${r}))`,
    `=IF(A${r}="","",SUMIFS(${actual("G")},${actual("B")},Controls!$A$6,${actual("E")},A${r}))`,
    `=IF(A${r}="","",SUMIFS(Projects!$N$6:$N$155,Projects!$E$6:$E$155,A${r},Projects!$J$6:$J$155,"Live",Projects!$L$6:$L$155,"<"&DATE(Controls!$A$6+1,1,1)))`
  ]),{B:money,C:money,D:money});
}
function landed(w,demo) {
  const d=grid(w,"Dashboard","Sourcing scenario comparison","Compare equal SKU baskets. All totals are in the selected reporting currency.",["Scenario","Valid lines","Order landed","Annual base","Annual low duty","Annual high duty","Flagged rows"],[22,15,17,18,20,20,15]);
  const settings=grid(w,"Controls","Currency and tariff sensitivity","Stress adjustments shift the entered duty rate in percentage points, with a floor of zero.",["Reporting currency","Low adjustment","High adjustment"],[23,19,19]);
  inputs(settings,1,3,[["USD",-.05,.10]],{B:pct,C:pct});
  const q=grid(w,"Cost Model","Landed cost by supplier and SKU","Factory price and tooling use quote currency. All other charges and duty base are per order in reporting currency.",["Scenario","Supplier","SKU","Quote currency","FX rate","Factory / unit","Order qty","Intl freight","Local freight","Insurance","Customs fees","Duty rate","Customs value","Tooling","Tooling units","Other","Annual units","Factory total","Duty total","Tooling / unit","Order landed","Landed / unit","Annual base","Annual low","Annual high","Input check"],[22,22,14,17,14,16,14,14,14,14,14,14,16,14,16,14,15,16,16,16,16,16,16,16,16,22]);
  const samples=[
    ["Direct import","Blue Mesa Works","CH-10","EUR",1.1,6.5,1000,820,250,70,125,.08,7150,3200,16000,100,12000],
    ["Direct import","Blue Mesa Works","CH-20","EUR",1.1,4.2,1500,650,200,70,125,.08,6930,1000,18000,60,18000],
    ["Domestic source","Red Pine Assembly","CH-10","USD",1,8.2,1000,0,220,25,0,0,0,2200,16000,60,12000],
    ["Domestic source","Red Pine Assembly","CH-20","USD",1,5.8,1500,0,240,25,0,0,0,0,0,45,18000],
    ["Nearshore","Copper Ridge","CH-10","MXN",.055,128,1000,280,220,40,90,.035,7040,35000,16000,80,12000],
    ["Nearshore","Copper Ridge","CH-20","MXN",.055,91,1500,320,230,50,90,.035,7507.5,12000,18000,40,18000]
  ];
  inputs(q,160,17,demo?samples:[],{E:"0.00000",F:money,H:money,I:money,J:money,K:money,L:pct,M:money,N:money,P:money});
  formulas(q,17,seq(160,r=>[
    `=IF(Z${r}="Ready",E${r}*F${r}*G${r},"")`,
    `=IF(Z${r}="Ready",L${r}*M${r},"")`,
    `=IF(Z${r}="Ready",IF(N${r}=0,0,N${r}*E${r}/O${r}),"")`,
    `=IF(Z${r}="Ready",R${r}+S${r}+G${r}*T${r}+SUM(H${r}:K${r})+P${r},"")`,
    `=IF(Z${r}="Ready",U${r}/G${r},"")`,
    `=IF(Z${r}="Ready",V${r}*Q${r},"")`,
    `=IF(AND(Z${r}="Ready",ISNUMBER(Controls!$B$6),Controls!$B$6<=0),(U${r}-S${r}+MAX(0,L${r}+Controls!$B$6)*M${r})/G${r}*Q${r},"")`,
    `=IF(AND(Z${r}="Ready",ISNUMBER(Controls!$C$6),Controls!$C$6>=0),(U${r}-S${r}+(L${r}+Controls!$C$6)*M${r})/G${r}*Q${r},"")`,
    `=IFERROR(IF(COUNTA(A${r}:Q${r})=0,"",IF(OR(COUNTBLANK(A${r}:D${r})>0,COUNT(E${r}:Q${r})<>13,MIN(E${r}:Q${r})<0,E${r}<=0,G${r}<=0,G${r}<>INT(G${r}),AND(N${r}>0,O${r}<=0),AND(L${r}>0,M${r}<=0),COUNTIF(Dashboard!$A$6:$A$13,A${r})<>1,COUNTIFS($A$6:$A$165,A${r},$B$6:$B$165,B${r},$C$6:$C$165,C${r})<>1),"Review inputs","Ready")),"Review inputs")`
  ]),{R:money,S:money,T:money,U:money,V:money,W:money,X:money,Y:money});
  warnings(q,"Z6:Z165",'Z6="Review inputs"');
  inputs(d,8,1,demo?[["Direct import"],["Domestic source"],["Nearshore"]]:[]);
  const model=c=>`'Cost Model'!$${c}$6:$${c}$165`;
  formulas(d,1,seq(8,r=>[
    `=IF(A${r}="","",COUNTIFS(${model("A")},A${r},${model("Z")},"Ready"))`,
    ...["U","W","X","Y"].map((c,i)=>`=IF(OR(B${r}=0,A${r}="",G${r}>0${i===2?',NOT(ISNUMBER(Controls!$B$6)),Controls!$B$6>0':i===3?',NOT(ISNUMBER(Controls!$C$6)),Controls!$C$6<0':''}),"",SUMIF(${model("A")},A${r},${model(c)}))`),
    `=IF(A${r}="","",COUNTIFS(${model("A")},A${r},${model("Z")},"Review inputs"))`
  ]),{C:money,D:money,E:money,F:money});
  d.getRange("A16").values=[["Model exceptions"]];
  d.getRange("B16").formulas=[[`=COUNTIF(${model("Z")},"Review inputs")`]];
  warnings(d,"G6:G13",'AND(ISNUMBER(G6),G6>0)');
  d.getRange("I5:L5").values=[["Scenario","Annual base","Low duty","High duty"]];
  d.getRange("I6:L13").formulas=seq(8,r=>["A","D","E","F"].map(c=>`=IF(${c}${r}="","",${c}${r})`));
  chart(d,"bar","I5:L13","Annual tariff sensitivity","A19","H37","#,##0");
}
const model = {
  "rfq-supplier-comparison": rfq, "procurement-savings-tracker": savings, "advanced-landed-cost-calculator": landed
};
await mkdir("private/products/source",{recursive:true});
await mkdir("public/product-previews",{recursive:true});
await writeFile("private/products/source/guide-content.json",JSON.stringify(guide,null,2));
const requestedProducts = new Set(process.argv.slice(2));
for (const [key, build] of Object.entries(model)) {
  if (requestedProducts.size && !requestedProducts.has(key)) continue;
  for (const demo of [true,false]) {
    const w = Workbook.create();
    build(w,demo);
    notes(w,key,demo);
    const file = await SpreadsheetFile.exportXlsx(w);
    const filename = `private/products/source/${key}-${demo?"example":"clean"}.xlsx`;
    await file.save(filename);
    await rm(`${filename}.inspect.ndjson`, { force: true });
    if (demo) {
      const ranges = {"rfq-supplier-comparison":"A1:H39","procurement-savings-tracker":"A1:N25","advanced-landed-cost-calculator":"A1:H37"};
      try {
        const preview=await w.render({sheetName:"Dashboard",range:ranges[key],scale:1.4,format:"png"});
        await writeFile(`public/product-previews/${key}.png`, new Uint8Array(await preview.arrayBuffer()));
      } catch(error) { console.error(key,"preview",error); }
    }
  }
}
