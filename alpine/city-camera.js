// Shared Ferrari body-origin coordinates also used on the Alpine course.
export function cameraSpec(cabin,wet,speed){
  if(cabin)return {fov:74,cabin:true,eye:[-.346,1.032,.133],tilt:-.15}
  return {fov:57,cabin:false,height:wet?2.30:2.62,distance:5.15+Math.abs(speed)*.042}
}
