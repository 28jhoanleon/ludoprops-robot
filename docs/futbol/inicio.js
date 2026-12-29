/* Tema y clases de arranque de Props Fútbol: corre antes de dibujar nada */
try{const t=JSON.parse(localStorage.getItem("tema")||'"auto"');if(t!="auto")document.documentElement.dataset.theme=t}catch (e) { console.debug("tema", e) }
{const q=new URLSearchParams(location.search).get("partes");for(const p of (q!=null?q:"1,2,3,4,5,6").split(","))if(p)document.documentElement.classList.add("p"+p);const r=document.documentElement;r.dataset.est=new URLSearchParams(location.search).get("est")||"c";r.dataset.t=r.dataset.theme||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light")}
