// Adds listeners to a target, { type: handler }, and answers the function that takes them off again: an
// effect's whole body.
//   options   addEventListener's own
export const listen = (target, handlers, options) => {
  const added = Object.entries(handlers);
  for (const [type, handler] of added) target.addEventListener(type, handler, options);
  return () => {
    for (const [type, handler] of added) target.removeEventListener(type, handler, options);
  };
};
