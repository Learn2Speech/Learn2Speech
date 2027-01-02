// Runs before the first paint (see view.ts, which must agree with it)
export const HOME_VIEW_SCRIPT = `try{var v=localStorage.getItem("l2s-home-view")}catch(e){}document.documentElement.dataset.home=v==="walk"||v==="read"?v:matchMedia("(prefers-reduced-motion: reduce)").matches?"read":"walk"`;
