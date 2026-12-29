/* Tema guardado: se aplica antes que todo lo demás, así no parpadea */
try{const t=JSON.parse(localStorage.getItem("tema")||'"auto"');if(t!="auto")document.documentElement.dataset.theme=t}catch (e) { console.debug("inicio", e) }
