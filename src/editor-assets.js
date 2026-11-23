/* Editor-only cleanup: keep references from every hero/task, including disabled ones. */
(function(root){'use strict';
function unused(project){
 const refs=new Set([
  project.design.background,project.design.screenBackground,
  project.screens.startAvatar,project.screens.startGif,project.screens.phoneAvatar,project.screens.phoneGif,
  ...['win','complete','lose'].map(k=>project.screens[k+'Image']),
  ...['ring','correct','wrong'].map(k=>project.sounds[k+'Asset'])
 ]);
 for(const hero of project.heroes){
  refs.add(hero.avatar);
  for(const task of hero.tasks){refs.add(task.image);refs.add(task.audio);}
 }
 return Object.entries(project.assets).filter(([id])=>!refs.has(id)).map(([id,asset])=>{
  const data=asset.data.slice(asset.data.indexOf(',')+1);
  const padding=data.endsWith('==')?2:data.endsWith('=')?1:0;
  return {id,name:asset.name,bytes:Math.max(0,Math.floor(data.length*3/4)-padding)};
 });
}
function clean(project){
 const files=unused(project);
 for(const file of files)delete project.assets[file.id];
 return files;
}
root.PhoneEditorAssets={unused,clean};
})(globalThis);
