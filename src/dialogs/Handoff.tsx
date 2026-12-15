import { useEffect, useState } from "react";
import { useHacklet, useRouter } from "hacklet/sdk/react";
import { useAccount } from "../account/Account";
import { Panel } from "../sheets/Panel";
import { Icon } from "../ui/Icon";
import { useToast } from "../ui/feedback";
import { beginUnlock, chatPage, unlocking, limitWebsite, protectedStep, type Step } from "../routes";

const reasons = {
  login: "Sign in", signup:"Create account", challenge:"Confirm your identity", passcode:"Unlock Messages",
};
export function Handoff({step,cancel}:{step:Step;cancel():void}) {
  const {state,viewWebsite,navigate,setLeaveGuard,back} = useRouter();
  const { show } = useToast();
  const page = state.contexts.primary;
  const [waiting,wait] = useState(false);
  const reason = reasons[step];
  function dismiss() {
    setLeaveGuard(null);
    cancel();
    if (waiting) back();
  }
  function proceed() {
    setLeaveGuard(null);
    if (protectedStep(page.url) === step) {
      cancel();
      if(step==="passcode")beginUnlock();else limitWebsite(true);
      viewWebsite("primary");
    } else if (step === "login" || step === "signup") {
      wait(true);
      navigate({url:step === "login" ? "/i/flow/login" : "/i/flow/signup",context:"primary"});
    } else cancel();
  }
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => {
      cancel();
      show({text:"Couldn’t open this step. Please try again."});
    },15000);
    return () => clearTimeout(timer);
  },[waiting,show,cancel]);
  useEffect(() => {
    if (!waiting || protectedStep(page.url) !== step || page.page.status !== "ready") return;
    setLeaveGuard(null);
    cancel();
    limitWebsite(true);
    viewWebsite("primary");
  },[waiting,page,step,cancel,setLeaveGuard,viewWebsite]);
  return <Panel kind="dialog" title={reason} close={dismiss}>
    <h2>{reason} on X</h2>
    <p>{step === "challenge" ? "X needs a security check. Nothing will be sent again." :
      step === "passcode" ? "Enter your passcode only on X to unlock encrypted messages." :
      "Continue on x.com. Only X handles your sign-in details."}</p>
    <p>Choose Done to return. We’ll check your account again.</p>
    <button className="button primary" disabled={waiting} onClick={proceed}>{waiting ? "Opening…" : "Continue ↗︎ opens website"}</button>
    <button className="button secondary" onClick={dismiss}>Cancel</button>
  </Panel>;
}

// Only the foreground router controls the pin. A return starts a fresh read, never a submission.
export function useWebsiteReturn() {
  const client = useHacklet();
  const {revealed,done,reload,state} = useRouter();
  const {boundary,lease} = useAccount();
  const [visit,setVisit] = useState<{id:string;generation?:number;protected:boolean;unlock:boolean;document:number}|null>(null);
  useEffect(() => {
    if (revealed && !visit) {
      setVisit({id:revealed,generation:lease?.generation,document:state.contexts[revealed].generation,unlock:revealed==="primary" && unlocking() && chatPage(state.contexts[revealed].url),protected:unlocking() || !!protectedStep(state.contexts[revealed].url)});
    } else if (visit && revealed && visit.protected && (lease?.generation !== visit.generation || (visit.unlock && !chatPage(state.contexts[visit.id].url)))) {
      done(visit.id);
    } else if (visit && !revealed) {
      if (state.contexts[visit.id].pin === "user") done(visit.id);
      limitWebsite(false);
      setVisit(null);
      client.context(visit.id).resync();
      if (visit.id !== "primary") client.context("primary").resync();
      if (visit.unlock && lease && !lease.signal.aborted && lease.generation===visit.generation && chatPage(state.contexts.primary.url)) {
        client.debug("unlock.return",{sameDocument:visit.document===state.contexts.primary.generation});
        return;
      }
      if (boundary.get().lease) void boundary.clear().then(() => reload(visit.id));
      else reload(visit.id);
    }
  },[client,visit,revealed,state,lease,boundary,reload,done]);
}

export function SignedOut({request}:{request(step:Step):void}) {
  return <section className="signed-out"><Icon name="x" size={48}/>
    <h1>See what’s happening in the world right now.</h1>
    <button className="button primary" onClick={() => request("login")}>Sign in ↗︎ opens website</button>
    <button className="button secondary" onClick={() => request("signup")}>Create account ↗︎ opens website</button>
    <p>Sign-in happens on x.com.</p>
  </section>;
}
