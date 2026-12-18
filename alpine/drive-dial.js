const {PI:pi,cos,sin}=Math
export function drawDial(c,v,gear,rpm){
c.clearRect(0,0,520,490);c.save();c.translate(260,267)
let bg=c.createRadialGradient(0,0,70,0,0,225);bg.addColorStop(0,'#09121bac');bg.addColorStop(1,'#09121b00');c.fillStyle=bg;c.fillRect(-230,-230,460,460)
for(let i=0;i<60;i++){
let a=pi*(.8+i*1.4/60)
c.strokeStyle=i>=50?'#ff402b':i/60<rpm?'white':'#ffffff66';c.lineWidth=9;c.beginPath();c.arc(0,0,211,a,a+.048);c.stroke()
if(i%5===0){c.beginPath();c.moveTo(189*cos(a),189*sin(a));c.lineTo(200*cos(a),200*sin(a));c.lineWidth=3;c.stroke()}}
function label(txt,y,size,color='white'){c.font=size+'px Race';c.fillStyle=color;c.textAlign='center';c.fillText(txt,0,y)}
c.transform(1,0,-.13,1,0,0)
label(v,41,148);label('КМ/Ч',91,30,'#fff');c.fillStyle='#ff402b';c.beginPath();c.roundRect(-32,-153,64,57,12);c.fill();label(gear,-108,43);c.restore()
}
