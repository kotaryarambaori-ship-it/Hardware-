const grid=document.getElementById("productGrid");
const search=document.getElementById("searchInput");
const filter=document.getElementById("categoryFilter");
let products=[];
const fallback=[
{id:1,name:"Cement",category:"Building Materials",description:"Cement bags for home and construction work",image:"https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=900&q=85"},
{id:2,name:"TMT Steel Bars",category:"Building Materials",description:"Steel bars for strong construction",image:"https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?w=900&q=85"},
{id:3,name:"Wall Paint",category:"Paints & Finishes",description:"Interior and exterior paint options",image:"https://images.unsplash.com/photo-1562259949-e8e7689d7828?w=900&q=85"},
{id:4,name:"PVC Pipes",category:"Plumbing",description:"Pipes and plumbing essentials",image:"https://images.unsplash.com/photo-1585704032915-c3400ca199e7?w=900&q=85"},
{id:5,name:"Electrical Switches",category:"Electrical",description:"Switches, wires and electrical fittings",image:"https://images.unsplash.com/photo-1558008258-3256797b43f3?w=900&q=85"},
{id:6,name:"Power Tools",category:"Tools",description:"Useful tools for repair and construction",image:"https://images.unsplash.com/photo-1504148455328-c376907d081c?w=900&q=85"}
];
function render(){
 const q=search.value.trim().toLowerCase(),c=filter.value;
 const list=products.filter(p=>(!c||p.category===c)&&(!q||[p.name,p.category,p.description].join(" ").toLowerCase().includes(q)));
 grid.innerHTML=list.length?list.map(p=>`<article class="product-card"><img loading="lazy" src="${escapeHtml(p.image||"")}" alt="${escapeHtml(p.name)}" onerror="this.src='https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?w=900&q=80'"><div class="product-info"><small>${escapeHtml(p.category)}</small><h3>${escapeHtml(p.name)}</h3><p>${escapeHtml(p.description||"Product details available on enquiry.")}</p><div class="product-bottom"><b>रेट पूछें</b><button data-product="${escapeHtml(p.name)}">Enquiry ↗</button></div></div></article>`).join(""):'<div class="empty">इस खोज में सामान नहीं मिला। दूसरी कैटेगरी चुनें।</div>';
 grid.querySelectorAll("button[data-product]").forEach(b=>b.addEventListener("click",()=>{document.querySelector("#contact textarea").value=b.dataset.product+" की कीमत और उपलब्धता बताएं।";document.getElementById("contact").scrollIntoView({behavior:"smooth"});}));
}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function loadProducts(){try{const r=await fetch("/api/products");if(!r.ok)throw Error();products=await r.json();}catch{products=fallback;}render();}
search.addEventListener("input",render);
async function searchOnlineProducts(){
 const query=search.value.trim(); const status=document.getElementById("onlineSearchStatus"); const button=document.getElementById("onlineSearchBtn");
 if(!query){search.focus();status.textContent="पहले सामान का नाम लिखें, फिर खोजें।";return;}
 button.disabled=true;button.textContent="ऑनलाइन खोज रहे हैं…";status.textContent="इंटरनेट से सामान और कीमतें लाई जा रही हैं…";grid.innerHTML="";
 try{
  const response=await fetch("/api/shopping-search?q="+encodeURIComponent(query)); const data=await response.json();
  if(!response.ok)throw new Error(data.error||"ऑनलाइन खोज पूरी नहीं हुई।");
  const items=data.items||[];
  if(!items.length){status.textContent="इस नाम से अभी ऑनलाइन सामान नहीं मिला। दूसरा नाम लिखकर देखें।";return;}
  status.textContent="“"+query+"” के "+items.length+" ऑनलाइन परिणाम मिले। कीमत और उपलब्धता विक्रेता की साइट पर बदल सकती है।";
  grid.innerHTML=items.map(item=>{
   const image=/^https?:\/\//i.test(item.thumbnail||"")?item.thumbnail:""; const link=/^https?:\/\//i.test(item.link||"")?item.link:"";
   return '<article class="product-card online-product-card"><img loading="lazy" src="'+escapeHtml(image)+'" alt="'+escapeHtml(item.title)+'" onerror="this.style.display=\'none\'"><div class="product-info"><small>'+escapeHtml(item.source||"ऑनलाइन विक्रेता")+'</small><h3>'+escapeHtml(item.title)+'</h3><p>'+(item.rating?("रेटिंग: "+escapeHtml(item.rating)):"")+(item.delivery?escapeHtml(item.delivery):"")+'</p><div class="product-bottom"><b>'+escapeHtml(item.price||"कीमत देखें")+'</b>'+(link?'<a class="online-buy-link" href="'+escapeHtml(link)+'" target="_blank" rel="noopener noreferrer">विक्रेता देखें ↗</a>':"")+'</div></div></article>';
  }).join("");
 }catch(error){status.textContent=error.message;grid.innerHTML="";}
 finally{button.disabled=false;button.textContent="ऑनलाइन सामान खोजें ↗";}
}
document.getElementById("onlineSearchBtn").addEventListener("click",searchOnlineProducts);
search.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();searchOnlineProducts();}});
filter.addEventListener("change",render);
document.querySelectorAll("[data-category]").forEach(a=>a.addEventListener("click",()=>{filter.value=a.dataset.category;render();}));
document.getElementById("menuToggle").addEventListener("click",()=>document.getElementById("nav").classList.toggle("open"));
document.querySelectorAll("#nav a").forEach(a=>a.addEventListener("click",()=>document.getElementById("nav").classList.remove("open")));
document.getElementById("year").textContent=new Date().getFullYear();
document.getElementById("enquiryForm").addEventListener("submit",async e=>{
 e.preventDefault();const form=e.currentTarget,status=document.getElementById("formStatus"),button=form.querySelector("button");
 button.disabled=true;button.textContent="भेजा जा रहा है…";status.textContent="";
 const data=Object.fromEntries(new FormData(form).entries());
 try{const r=await fetch("/api/enquiries",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...data,items:[]})});const result=await r.json();if(!r.ok)throw Error(result.error||"Enquiry नहीं भेजी जा सकी।");status.textContent="धन्यवाद! आपकी enquiry सेव हो गई। Reference: "+result.reference;status.style.color="#16834a";form.reset();}
 catch(err){status.textContent=err.message+" (Database connect होने के बाद enquiry online सेव होगी।)";status.style.color="#bd3d2d";}
 finally{button.disabled=false;button.innerHTML='Enquiry भेजें <b>→</b>';}
});
loadProducts();