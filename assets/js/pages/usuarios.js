

export function enter(container) {
  const controller = new AbortController();
 


    
  

  return () => {
    controller.abort();
  };
}

    