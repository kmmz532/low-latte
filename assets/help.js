// Keep native popover click/tap and keyboard behavior. Mouse hover adds a temporary open state.
for(const chip of document.querySelectorAll('.help-chip[popovertarget]')){
 const panel=document.getElementById(chip.getAttribute('popovertarget'));
 if(!panel||typeof panel.showPopover!=='function')continue;
 let hovered=false,timer;
 const cancel=()=>clearTimeout(timer);
 const open=()=>panel.matches(':popover-open');
 const leave=()=>{cancel();if(hovered)timer=setTimeout(()=>{if(!chip.matches(':hover')&&!panel.matches(':hover')&&hovered&&open())panel.hidePopover();},180);};
 chip.addEventListener('pointerenter',event=>{
  if(event.pointerType!=='mouse'||!matchMedia('(any-hover:hover)').matches)return;
  cancel();if(!open()){panel.showPopover();hovered=true;}
 });
 chip.addEventListener('pointerleave',leave);
 panel.addEventListener('pointerenter',cancel);
 panel.addEventListener('pointerleave',leave);
 chip.addEventListener('click',event=>{
  if(hovered&&open()){event.preventDefault();hovered=false;cancel();}
 });
 panel.addEventListener('toggle',()=>{if(!open()){hovered=false;cancel();}});
}
