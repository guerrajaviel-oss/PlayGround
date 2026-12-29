const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
let W,H,ground,scale,time=0,last=0,running=true;
const keys={};
function resize(){const d=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*d;canvas.height=H*d;ctx.setTransform(d,0,0,d,0,0);ground=H*.78;scale=Math.max(.7,Math.min(1.15,W/1100));}
addEventListener('resize',resize);resize();
const player={x:W*.28,y:ground-38,w:28,h:48,vx:0,vy:0,face:1,hp:5,maxhp:5,inv:0,slash:0,dash:0,canDash:true,grounded:true};
const boss={x:W*.72,y:ground-100,w:88,h:118,hp:100,maxhp:100,state:'idle',timer:0,phase:0,flash:0,atk:0,vy:0,grounded:true};
let particles=[],orbs=[],projectiles=[],trails=[],state='title',intro=0,shake=0,slashHit=false;let enemies=[],cameraX=0,levelComplete=false,routeLength=2300;
let gamepadJump=false,gamepadDash=false,gamepadSlash=false,gamepadPause=false,lastGamepadMove=0;

function pollGamepad(){
 const pads=navigator.getGamepads?navigator.getGamepads():[];
 let pad=null;
 for(const p of pads){if(p&&p.connected){pad=p;break}}
 if(!pad)return;
 const lx=(pad.axes[0]||0),ly=(pad.axes[1]||0);
 if(Math.abs(lx)>0.18||Math.abs(ly)>0.18)lastGamepadMove=performance.now();
 keys.ArrowLeft=lx<-0.22;
 keys.ArrowRight=lx>0.22;
 keys.KeyA=lx<-0.22;
 keys.KeyD=lx>0.22;
 const jump=!!(pad.buttons[0]?.pressed||pad.buttons[12]?.pressed||ly<-0.75);
 const dash=!!(pad.buttons[1]?.pressed||pad.buttons[5]?.pressed||pad.buttons[7]?.pressed);
 const slash=!!(pad.buttons[2]?.pressed||pad.buttons[3]?.pressed||pad.buttons[4]?.pressed||pad.buttons[6]?.pressed);
 const pause=!!(pad.buttons[9]?.pressed);
 keys.KeyZ=jump;keys.KeyC=dash;keys.KeyX=slash;
 if(pause&&!gamepadPause&&(state==='title'||state==='win'||state==='dead'))reset();
 gamepadPause=pause;
 gamepadJump=jump;gamepadDash=dash;gamepadSlash=slash;
}

addEventListener('gamepadconnected',e=>{console.log('Controller connected:',e.gamepad.id);burst(W/2,H/2,20,'#cceeff')});
addEventListener('gamepaddisconnected',e=>console.log('Controller disconnected:',e.gamepad.id));
function makeEnemies(){
 enemies=[];
 const kinds=['crawler','flier','spitter','sentry','charger'];
 const positions=[520,760,1030,1320,1580,1840,2050];
 for(let i=0;i<positions.length;i++){let kind=kinds[i%kinds.length];enemies.push({kind,x:positions[i],y:kind==='flier'?ground-150:ground-20,w:kind==='crawler'?32:34,h:kind==='crawler'?24:44,hp:kind==='sentry'?4:2,maxhp:kind==='sentry'?4:2,vx:0,vy:0,dir:-1,timer:Math.random(),dead:false,flash:0,shot:0})}
}
function enterBoss(){state='fight';boss.x=Math.max(W*.72,cameraX+W*.72);boss.y=ground-100;projectiles=[];burst(boss.x,boss.y,30,'#e8c8ff')}
function reset(){Object.assign(player,{x:150,y:ground-38,vx:0,vy:0,hp:5,inv:0,slash:0,dash:0,canDash:true});Object.assign(boss,{x:W*.72,y:ground-100,hp:100,state:'idle',timer:1,phase:0,flash:0,atk:0,vy:0,grounded:true});particles=[];orbs=[];projectiles=[];trails=[];cameraX=0;levelComplete=false;makeEnemies();state='route';shake=0;intro=0;}
addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))e.preventDefault();keys[e.code]=true;if(state==='title'||state==='win'||state==='dead')reset();});
addEventListener('keyup',e=>keys[e.code]=false);
for(const b of document.querySelectorAll('.btn')){const down=e=>{e.prevent.preventDefault?.();keys[b.dataset.key]=true};const up=e=>{keys[b.dataset.key]=false};b.addEventListener('pointerdown',down);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);}
function rects(a,b,pad=0){return a.x-a.w/2+pad<b.x+b.w/2-pad&&a.x+a.w/2-pad>b.x-b.w/2+pad&&a.y-a.h/2+pad<b.y+b.h/2-pad&&a.y+a.h/2-pad>b.y+b.h/2+pad}
function burst(x,y,n=12,color='#aeeaff'){for(let i=0;i<n;i++){let a=Math.random()*Math.PI*2,s=Math.random()*220+40;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,r:Math.random()*3+1,life:1,color})}}
function startBossAttack(){const hp=boss.hp/boss.maxhp;const roll=Math.random();if(hp<.45&&roll<.45)boss.state='dash';else if(roll<.62)boss.state='leap';else if(roll<.82)boss.state='spikes';else boss.state='orbs';boss.timer=0;boss.atk=0;}
function updateRoute(dt){
 for(let i=enemies.length-1;i>=0;i--){let e=enemies[i];if(e.dead){e.timer-=dt;continue}e.timer+=dt;if(e.flash>0)e.flash-=dt;
  if(e.kind==='crawler'){e.dir=(player.x<e.x?-1:1);e.vx=e.dir*55;e.x+=e.vx*dt}
  if(e.kind==='flier'){e.x+=Math.sin(e.timer*1.7+i)*30*dt;e.y=ground-150+Math.sin(e.timer*2+i)*32}
  if(e.kind==='spitter'){e.dir=(player.x<e.x?-1:1);e.shot-=dt;if(e.shot<=0&&Math.abs(player.x-e.x)<600){e.shot=1.8;let dx=player.x-e.x,dy=player.y-e.y,ln=Math.hypot(dx,dy)||1;projectiles.push({x:e.x,y:e.y-10,vx:dx/ln*150,vy:dy/ln*150,life:4,type:'orb',phase:0})}}
  if(e.kind==='sentry'){e.dir=(player.x<e.x?-1:1);if(Math.abs(player.x-e.x)<220)e.shot=1}
  if(e.kind==='charger'){if(Math.abs(player.x-e.x)<260)e.dir=(player.x<e.x?-1:1);e.x+=e.dir*(Math.abs(player.x-e.x)<260?150:35)*dt}
  if(player.slash>0&&Math.abs(player.x+player.face*42-e.x)<55&&Math.abs(player.y-e.y)<70){e.hp--;e.flash=.12;e.vx=-e.dir*100;player.slash=.05;if(e.hp<=0){e.dead=true;burst(e.x,e.y,16,e.kind==='flier'?'#ffd6ff':'#cbdcff')}}
  if(player.inv<=0&&rects(player,e,8))hitPlayer();
 }
 // camera and route threshold
 cameraX=Math.max(0,Math.min(routeLength-W*.25,player.x-W*.28));
 if(player.x>routeLength){enterBoss();levelComplete=true}
}
function update(dt){time+=dt;pollGamepad();if(state==='title'||state==='win'||state==='dead')return;intro+=dt;if(state==='route')updateRoute(dt);if(player.inv>0)player.inv-=dt;if(player.slash>0)player.slash-=dt;if(player.dash>0)player.dash-=dt;if(boss.flash>0)boss.flash-=dt;if(shake>0)shake-=dt;
 if(player.inv>0&&Math.sin(time*38)>0); 
 let ax=0;if(keys.ArrowLeft||keys.KeyA)ax-=1;if(keys.ArrowRight||keys.KeyD)ax+=1;if(ax)player.face=ax;
 if(player.dash<=0){player.vx+=(ax*310-player.vx)*Math.min(1,dt*12)}else player.vx=player.face*540;
 if((keys.KeyZ||keys.ArrowUp||keys.KeyW||keys.Space)&&player.grounded){player.vy=-520;player.grounded=false;burst(player.x,player.y+22,5,'#a4bac4')}
 if(keys.KeyC&&player.canDash&&player.dash<=0&&player.grounded===false){player.dash=.18;player.inv=Math.max(player.inv,.22);player.canDash=false;player.vx=player.face*650;burst(player.x,player.y,8,'#b8e8f4')}
 if(player.grounded)player.canDash=true;
 if(keys.KeyX&&!player.slash){player.slash=.16;slashHit=false;burst(player.x+player.face*38,player.y,3,'#dcecff')}
 player.vy+=1050*dt;player.x+=player.vx*dt;player.y+=player.vy*dt;if(player.y+player.h/2>=ground){player.y=ground-player.h/2;player.vy=0;player.grounded=true}player.x=Math.max(42,Math.min(W-42,player.x));
 if(player.slash>0&&!slashHit){const sx=player.x+player.face*42,sy=player.y;if(Math.abs(sx-boss.x)<75&&Math.abs(sy-boss.y)<95){slashHit=true;boss.hp-=boss.state==='dash'?7:5;boss.flash=.12;shake=.09;burst(boss.x,boss.y-20,12,'#f1f5df');if(boss.hp<=0){boss.hp=0;burst(boss.x,boss.y,40,'#edfaff');state='win'}}}
 boss.timer+=dt;if(boss.state==='idle'&&boss.timer>1.15){startBossAttack()}if(boss.state==='dash'){if(boss.atk===0){boss.atk=1;boss.timer=0;boss.face=boss.x>player.x?-1:1}if(boss.timer<.45){boss.x+=boss.face*-10}else if(boss.timer<1.05){boss.x+=boss.face*-520*dt}else if(boss.timer>1.15){boss.state='idle';boss.timer=0}boss.x=Math.max(70,Math.min(W-70,boss.x))} 
 if(boss.state==='leap'){if(boss.atk===0){boss.atk=1;boss.timer=0;boss.vy=-620;boss.face=player.x>boss.x?1:-1}boss.vy+=1050*dt;boss.y+=boss.vy*dt;boss.x+=boss.face*250*dt;if(boss.y+boss.h/2>=ground){boss.y=ground-boss.h/2;boss.vy=0;boss.grounded=true}if(boss.timer>.9){boss.state='idle';boss.timer=0}}
 if(boss.state==='spikes'){if(boss.timer===0){}}if(boss.state==='spikes'&&boss.atk===0&&boss.timer>.55){boss.atk=1;for(let i=0;i<7;i++)projectiles.push({x:60+i*(W-120)/6,y:ground-12,vx:0,vy:-10,life:2.2,type:'spike',phase:i*.12})}if(boss.state==='spikes'&&boss.timer>1.8){boss.state='idle';boss.timer=0}
 if(boss.state==='orbs'&&boss.atk===0&&boss.timer>.45){boss.atk=1;for(let i=-1;i<=1;i+=2)projectiles.push({x:boss.x,y:boss.y-20,vx:i*210,vy:-80,life:5,type:'orb',phase:i})}if(boss.state==='orbs'&&boss.timer>1.8){boss.state='idle';boss.timer=0}
 for(let i=projectiles.length-1;i>=0;i--){let p=projectiles[i];p.life-=dt;if(p.type==='orb'){p.x+=p.vx*dt;p.y+=Math.sin(time*5+p.phase)*25*dt;p.vx+=-p.phase*18*dt}else{p.phase+=dt;if(p.phase<1.2)p.y+=p.vy*0}if(p.life<=0||p.x<0||p.x>W)projectiles.splice(i,1)}
 for(let i=particles.length-1;i>=0;i--){let p=particles[i];p.life-=dt*1.5;p.vy+=500*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.life<=0)particles.splice(i,1)}
 for(let i=orbs.length-1;i>=0;i--){orbs[i].life-=dt;if(orbs[i].life<=0)orbs.splice(i,1)}
 if(player.inv<=0&&rects(player,boss,10)){hitPlayer()}
 for(const p of projectiles){if(p.type==='orb'&&player.inv<=0&&Math.hypot(p.x-player.x,p.y-player.y)<28)hitPlayer();if(p.type==='spike'&&p.phase>.65&&p.phase<1.5&&Math.abs(p.x-player.x)<24&&player.y+player.h/2>ground-70)hitPlayer()}
 if(player.y>H+100){player.hp=0;state='dead'}
}
function hitPlayer(){player.hp--;player.inv=1.2;player.vx=-boss.face*280;player.vy=-330;shake=.18;burst(player.x,player.y,14,'#bdeaff');if(player.hp<=0)state='dead'}
function roundRect(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function drawBackdrop(){
 let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,state==='route'?'#10101f':'#07111a');g.addColorStop(.55,'#18212c');g.addColorStop(1,'#15171a');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 // soft moonlit cavern shafts
 ctx.save();ctx.globalAlpha=.22;ctx.fillStyle='#f1c4ff';for(let i=0;i<5;i++){let x=((i*330-cameraX*.12)%(W+500))-100;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+180,0);ctx.lineTo(x+90,ground);ctx.lineTo(x-30,ground);ctx.fill()}ctx.restore();
 // ancient silhouette arches and hanging vines
 ctx.fillStyle='#0b1020';for(let i=-1;i<12;i++){let x=i*260-cameraX*.35;ctx.beginPath();ctx.moveTo(x,ground);ctx.quadraticCurveTo(x+90,ground-190,x+180,ground);ctx.fill();ctx.strokeStyle='#2a2840';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(x+45,0);ctx.quadraticCurveTo(x+70,100,x+55,ground-90);ctx.stroke()}
 ctx.fillStyle='#111520';ctx.fillRect(0,ground,W,H-ground);ctx.fillStyle='#a79ab8';ctx.fillRect(0,ground,W,3);
 ctx.fillStyle='#20212b';for(let x=(-cameraX*.65%58)-58;x<W;x+=58){ctx.beginPath();ctx.moveTo(x,ground+3);ctx.lineTo(x+20,ground+3);ctx.lineTo(x+14,ground+13);ctx.lineTo(x+4,ground+13);ctx.fill()}
}
function drawPlayer(){ctx.save();ctx.translate(player.x-(state==='route'?cameraX:0),player.y);if(player.inv>0&&Math.floor(time*20)%2)ctx.globalAlpha=.35;ctx.scale(player.face,1);ctx.fillStyle='#dce8e8';ctx.beginPath();ctx.moveTo(-12,-14);ctx.quadraticCurveTo(-25,-26,-17,-36);ctx.quadraticCurveTo(-7,-31,-5,-21);ctx.quadraticCurveTo(0,-42,13,-38);ctx.quadraticCurveTo(18,-28,15,-16);ctx.quadraticCurveTo(22,-10,20,5);ctx.lineTo(14,19);ctx.lineTo(5,17);ctx.lineTo(2,22);ctx.lineTo(-7,18);ctx.lineTo(-16,20);ctx.lineTo(-20,4);ctx.closePath();ctx.fill();ctx.fillStyle='#10171b';ctx.beginPath();ctx.arc(-7,-24,3,0,7);ctx.arc(7,-24,3,0,7);ctx.fill();ctx.fillStyle='#b9c6c8';ctx.fillRect(-4,17,8,6);ctx.restore();if(player.slash>0){ctx.save();ctx.translate(player.x+player.face*45,player.y);ctx.scale(player.face,1);ctx.strokeStyle='rgba(224,247,255,.9)';ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,0,55,-1.1,1.1);ctx.stroke();ctx.restore()}}
function drawBoss(){ctx.save();ctx.translate(boss.x-(state==='route'?cameraX:0),boss.y);if(boss.flash>0){ctx.shadowColor='#fff';ctx.shadowBlur=20}ctx.fillStyle='#bfc9c8';ctx.beginPath();ctx.moveTo(-42,52);ctx.quadraticCurveTo(-66,20,-51,-28);ctx.quadraticCurveTo(-35,-58,-14,-48);ctx.quadraticCurveTo(0,-72,16,-49);ctx.quadraticCurveTo(44,-58,54,-28);ctx.quadraticCurveTo(68,18,42,52);ctx.closePath();ctx.fill();ctx.fillStyle='#090e12';ctx.beginPath();ctx.moveTo(-48,-24);ctx.quadraticCurveTo(-26,-38,-17,-50);ctx.lineTo(-4,-34);ctx.quadraticCurveTo(0,-18,0,3);ctx.quadraticCurveTo(-20,-8,-48,-24);ctx.fill();ctx.beginPath();ctx.moveTo(48,-24);ctx.quadraticCurveTo(26,-38,17,-50);ctx.lineTo(4,-34);ctx.quadraticCurveTo(0,-18,0,3);ctx.quadraticCurveTo(20,-8,48,-24);ctx.fill();ctx.fillStyle='#080b0d';ctx.beginPath();ctx.ellipse(0,-8,30,38,0,0,7);ctx.fill();ctx.fillStyle='#dce8e6';ctx.beginPath();ctx.ellipse(-12,-18,4,7,.3,0,7);ctx.ellipse(12,-18,4,7,-.3,0,7);ctx.fill();ctx.fillStyle='#889395';ctx.beginPath();ctx.moveTo(-34,44);ctx.lineTo(-20,58);ctx.lineTo(-5,48);ctx.lineTo(5,48);ctx.lineTo(20,58);ctx.lineTo(34,44);ctx.fill();ctx.restore()}
function drawUI(){ctx.fillStyle='rgba(5,10,13,.72)';roundRect(28,24,250,34,17);ctx.fill();ctx.fillStyle='#9db1b5';ctx.fillRect(42,37,222*boss.hp/boss.maxhp,8);ctx.fillStyle='#dce9e8';ctx.font='14px Georgia';ctx.textAlign='left';ctx.fillText('THE PALE WARDEN',34,22);for(let i=0;i<player.maxhp;i++){ctx.beginPath();ctx.arc(W-38-i*28,42,8,0,7);ctx.fillStyle=i<player.hp?'#d9eded':'#26343a';ctx.fill()}ctx.textAlign='center';ctx.fillStyle='#aec1c5';ctx.font='15px Georgia';ctx.fillText('GEOM—V1',W/2,34)}
function drawProjectiles(){for(const p of projectiles){ctx.save();ctx.translate(p.x-(state==='route'?cameraX:0),p.y);if(p.type==='orb'){ctx.strokeStyle='#c8edf4';ctx.fillStyle='rgba(138,200,213,.18)';ctx.beginPath();ctx.arc(0,0,18,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#edfaff';ctx.beginPath();ctx.arc(0,0,5,0,7);ctx.fill()}else{ctx.fillStyle='rgba(194,222,224,.72)';ctx.beginPath();ctx.moveTo(0,-60*(Math.min(1,p.phase/.7)));ctx.lineTo(-9,0);ctx.lineTo(9,0);ctx.closePath();ctx.fill()}ctx.restore()}}
function drawEnemies(){
 for(const e of enemies){if(e.dead)continue;ctx.save();ctx.translate(e.x-cameraX,e.y);if(e.flash>0){ctx.shadowColor='#fff';ctx.shadowBlur=16}if(e.kind==='crawler'){ctx.fillStyle='#7f70a8';ctx.beginPath();ctx.ellipse(0,8,18,12,0,0,7);ctx.fill();ctx.fillStyle='#d9c8ef';ctx.beginPath();ctx.arc(-8,2,3,0,7);ctx.arc(8,2,3,0,7);ctx.fill();ctx.strokeStyle='#8f7bae';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-12,14);ctx.lineTo(-18,22);ctx.moveTo(12,14);ctx.lineTo(18,22);ctx.stroke()}
 else if(e.kind==='flier'){ctx.fillStyle='#f2a9bd';ctx.beginPath();ctx.moveTo(-20,0);ctx.quadraticCurveTo(-35,-22,-12,-18);ctx.quadraticCurveTo(0,-28,12,-18);ctx.quadraticCurveTo(35,-22,20,0);ctx.closePath();ctx.fill();ctx.fillStyle='#302b48';ctx.beginPath();ctx.arc(-7,-5,3,0,7);ctx.arc(7,-5,3,0,7);ctx.fill()}
 else if(e.kind==='spitter'){ctx.fillStyle='#71a8a1';ctx.beginPath();ctx.moveTo(-18,18);ctx.quadraticCurveTo(-24,-12,0,-20);ctx.quadraticCurveTo(24,-12,18,18);ctx.fill();ctx.fillStyle='#e0ffe9';ctx.beginPath();ctx.arc(-6,-7,3,0,7);ctx.arc(6,-7,3,0,7);ctx.fill()}
 else if(e.kind==='sentry'){ctx.fillStyle='#9d91c0';ctx.beginPath();ctx.moveTo(-16,18);ctx.lineTo(-18,-12);ctx.lineTo(0,-24);ctx.lineTo(18,-12);ctx.lineTo(16,18);ctx.fill();ctx.fillStyle='#ffe9fa';ctx.fillRect(-8,-8,5,5);ctx.fillRect(3,-8,5,5)}
 else{ctx.fillStyle='#d49a78';ctx.beginPath();ctx.moveTo(-20,18);ctx.quadraticCurveTo(-20,-16,0,-22);ctx.quadraticCurveTo(20,-16,20,18);ctx.fill();ctx.fillStyle='#fff1df';ctx.beginPath();ctx.arc(-7,-7,3,0,7);ctx.arc(7,-7,3,0,7);ctx.fill()}
 ctx.restore()}
}
function drawOverlay(){ctx.textAlign='center';if(state==='title'||state==='win'||state==='dead'){ctx.fillStyle='rgba(3,7,10,.72)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#edf6f5';ctx.font=`${Math.min(56,W*.07)}px Georgia`;ctx.fillText(state==='title'?'MOONPETAL GARDEN':state==='win'?'WARDEN VANQUISHED':'THE LIGHT FADES',W/2,H*.35);ctx.fillStyle='#91a7aa';ctx.font='16px Georgia';ctx.fillText(state==='title'?'A silent guardian awaits':'',W/2,H*.43);ctx.strokeStyle='#80979a';ctx.beginPath();ctx.moveTo(W/2-95,H*.47);ctx.lineTo(W/2+95,H*.47);ctx.stroke();ctx.fillStyle='#d4e2e2';ctx.font='18px Georgia';ctx.fillText(state==='title'?'PRESS ANY KEY':state==='win'||state==='dead'?'PRESS ANY KEY TO TRY AGAIN':'',W/2,H*.54);if(state==='title'){ctx.fillStyle='#879da1';ctx.font='13px Georgia';ctx.fillText('MOVE  A / D     JUMP  W     DASH  C     ATTACK  X',W/2,H*.64)}}}
function loop(now){let dt=Math.min(.033,(now-last)/1000||0);last=now;update(dt);ctx.save();if(shake>0)ctx.translate((Math.random()-1)*shake*18,(Math.random()-1)*shake*12);drawBackdrop();drawProjectiles();drawBoss();drawPlayer();drawEnemies();for(const p of particles){ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill()}ctx.restore();drawUI();drawOverlay();requestAnimationFrame(loop)}
requestAnimationFrame(loop);
