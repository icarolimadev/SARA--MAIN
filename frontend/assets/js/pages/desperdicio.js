


export function enter(container) {
  const controller = new AbortController();
 


    
  
  {
    signal: controller.signal
  }

  return () => {
    controller.abort();
  };
}
