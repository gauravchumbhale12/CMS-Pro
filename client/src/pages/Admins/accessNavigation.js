import { actions, groups, reports } from "../../rights";

export const fixed=(key)=>/search|filter/i.test(key);
export function fixedNavigation(p){
 const detail={...p.detail};
 for(const [group,items] of Object.entries(groups)) for(const [key,label] of Object.entries(items)) if(fixed(key)||fixed(label)) detail[group+"_"+key]=true;
 for(const [r] of reports) for(const [key,label] of Object.entries(actions)) if(fixed(key)||fixed(label)) detail[r+"_"+key]=true;
 return {...p,detail};
}

