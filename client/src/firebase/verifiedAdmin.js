// The signed admin ID is a prefetch hint only. Both documents must be
// confirmed by Firestore; never grant access based on a hint or local cache.
const validId=id=>typeof id==="string"&&id.length>0&&!id.includes("/");
export function watchVerifiedAdmin({hint,listenLink,listenProfile,onPending,onProfile,onDeny}){
  let closed=false,linkedId=null,profileId=null,profile=null,failed=false,epoch=0;
  let stopProfile=()=>{},stopLink=()=>{};
  const publish=()=>{
    if(closed||!linkedId||linkedId!==profileId)return;
    if(failed){onDeny("Unable to verify ERP permissions.");return}
    if(profile)onProfile(linkedId,profile);
  };
  const resetProfile=()=>{
    ++epoch;stopProfile();stopProfile=()=>{};profileId=null;profile=null;failed=false;
  };
  const attach=id=>{
    resetProfile();profileId=id;
    const current=epoch;
    stopProfile=listenProfile(id,snap=>{
      if(closed||current!==epoch||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
      profile=snap;publish();
    },()=>{
      if(closed||current!==epoch)return;
      profile=null;failed=true;publish();
    });
  };
  // Both listeners begin without waiting for the first network response.
  if(validId(hint))attach(hint);
  stopLink=listenLink(link=>{
    if(closed||link.metadata.fromCache||link.metadata.hasPendingWrites)return;
    const id=link.data()?.adminId;
    if(!link.exists()||!validId(id)){
      linkedId=null;resetProfile();onDeny("This account is not linked to an ERP admin.");return;
    }
    if(id!==linkedId){
      linkedId=id;onPending();
      // If a speculative listener failed or the link changed, read the actual linked document.
      if(profileId!==id||failed)attach(id);
    }
    publish();
  },()=>{
    if(closed)return;
    linkedId=null;resetProfile();onDeny("Unable to verify Firebase account.");
  });
  return ()=>{closed=true;resetProfile();stopLink()};
}
