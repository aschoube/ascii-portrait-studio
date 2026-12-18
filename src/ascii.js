export const CELL_WIDTH=12;
export const CELL_HEIGHT=20;
export const CANDIDATES=" .,:;-~+!=iIltfrcuvXYZJLCQ0OZmwkbdphao*#MW&%B8@$";

export function cropRectangle(width,height,mode='original'){
  if(!(width>0&&height>0))throw Error('The image has invalid dimensions.');
  if(mode==='original')return {x:0,y:0,width,height};
  const ratio=mode==='portrait'?4/5:1;
  const w=Math.min(width,height*ratio),h=w/ratio;
  return {x:(width-w)/2,y:(height-h)/2,width:w,height:h};
}

export function gridSize(width,height,columns=160){
  if(!(width>0&&height>0))throw Error('The image has invalid dimensions.');
  let cols=Math.max(1,Math.min(220,Math.round(columns)));
  let rows=Math.max(1,Math.round(height/width*cols*CELL_WIDTH/CELL_HEIGHT));
  if(rows>300){cols=Math.max(1,Math.round(cols*300/rows));rows=300;}
  return {columns:cols,rows};
}

export function mapPixels(rgba,columns,rows,palette,{gamma=1.6,invert=false}={}){
  if(rgba.length!==columns*rows*4)throw Error('Pixel buffer does not match the grid.');
  if(!Number.isFinite(gamma)||gamma<=0)throw Error('Brightness must be positive.');
  if(palette.length<2||palette[0].char!==' '||palette[0].density!==0)throw Error('The palette must begin with an empty cell.');
  const particles=[],lines=[];
  for(let y=0;y<rows;y++){
    let line='';
    for(let x=0;x<columns;x++){
      const offset=(y*columns+x)*4,alpha=rgba[offset+3]/255;
      const luminance=(.2126*rgba[offset]+.7152*rgba[offset+1]+.0722*rgba[offset+2])/255;
      const tone=(invert?1-luminance:luminance)**(1/gamma)*alpha;
      let index=0,difference=Infinity;
      for(let i=0;i<palette.length;i++){
        const distance=Math.abs(tone-palette[i].density);
        if(distance<difference){index=i;difference=distance;}
      }
      const char=palette[index].char;line+=char;
      if(char!==' '){
        const seed=((x*73856093^y*19349663)>>>0)/4294967295;
        particles.push({x,y,index,seed,birth:.15+y/rows*1.5+seed*.65});
      }
    }
    lines.push(line);
  }
  return {columns,rows,particles,text:lines.join('\n')+'\n'};
}
