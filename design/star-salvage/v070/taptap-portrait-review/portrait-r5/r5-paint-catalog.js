/* The new palette assets retain the exact original frame dimensions/anchors. */
(() => {
 const c=window.SurvivorArtCatalog;
 for(const id of ["player","r2_hull_armor"]) for(const name of ["blue","red","teal"]){
  c["r5_"+id+"_"+name]={...c[id],src:"./assets/r5-ui/"+id+"-"+name+".png"};
 }
})();