const mongoose = require('mongoose');

// The query for one of the signed-in person's own documents, named by the :id in
// the address. Ids that are malformed, unknown or someone else's must all get the
// same 404, so ids cannot be probed: `notFound` is that error, thrown here for a
// malformed id and by the caller when the query matches nothing.
const ownDocument = (req, notFound) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw notFound();
  return { _id: req.params.id, userId: req.user._id };
};

module.exports = { ownDocument };
