const Todo = require('../models/Todo');
const { handle } = require('../middleware/handle');
const { badRequest, notFound } = require('../utils/httpError');
const { ownDocument } = require('../utils/ownDocument');

// A personal list, not a project tracker: a ceiling keeps it a list (and the renumbering
// below cheap) and stops one account from filling the collection.
const MAX_TODOS = 200;
const MAX_TEXT = 200;

const todoNotFound = () => notFound('To-do not found');
// The code lets the client show its own (translated) message for this case.
const listFull = () => badRequest(`Your list is full (${MAX_TODOS} items). Clear some to add more.`, 'TODO_LIMIT');

const requireText = (raw) => {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text || text.length > MAX_TEXT) throw badRequest(`Text must be 1–${MAX_TEXT} characters`);
  return text;
};

const listFor = (userId) => Todo.find({ userId }).sort({ order: 1, _id: 1 });

// Writes order = position for every item whose order isn't already that.
const renumber = async (userId, todos) => {
  const ops = [];
  todos.forEach((todo, i) => {
    if (todo.order === i) return;
    ops.push({ updateOne: { filter: { _id: todo._id, userId }, update: { $set: { order: i } } } });
    todo.order = i;
  });
  if (ops.length) await Todo.bulkWrite(ops);
  return todos;
};

// GET /api/todos — the list, in order.
exports.getTodos = handle('GetTodos', 'Error fetching your to-do list', async (req, res) => {
  res.status(200).json({ success: true, data: await listFor(req.user._id) });
});

// POST /api/todos { text } — add an item at the end of the list.
exports.createTodo = handle('CreateTodo', 'Error adding the item', async (req, res) => {
  const userId = req.user._id;
  const text = requireText(req.body.text);
  if (await Todo.countDocuments({ userId }) >= MAX_TODOS) throw listFull();

  const last = await Todo.findOne({ userId }).sort({ order: -1 }).select('order');
  const todo = await Todo.create({ userId, text, order: last ? last.order + 1 : 0 });
  res.status(201).json({ success: true, data: todo });
});

// PUT /api/todos/:id { text?, done? } — edit the text and/or tick it.
exports.updateTodo = handle('UpdateTodo', 'Error updating the item', async (req, res) => {
  const query = ownDocument(req, todoNotFound);
  const { text, done } = req.body;
  const changes = {
    ...(text !== undefined && { text: requireText(text) }),
    ...(done !== undefined && { done }),
  };
  if (!Object.keys(changes).length) throw badRequest('Nothing to update');

  const todo = await Todo.findOneAndUpdate(query, { $set: changes }, { returnDocument: 'after', runValidators: true });
  if (!todo) throw todoNotFound();
  res.status(200).json({ success: true, data: todo });
});

// DELETE /api/todos/:id — the others keep their order: the gap it leaves doesn't matter,
// only the relative order does.
exports.deleteTodo = handle('DeleteTodo', 'Error removing the item', async (req, res) => {
  const todo = await Todo.findOneAndDelete(ownDocument(req, todoNotFound));
  if (!todo) throw todoNotFound();
  res.status(200).json({ success: true, data: { _id: todo._id } });
});

// PUT /api/todos/reorder { ids } — the WHOLE list in its new order. Every one of the
// person's ids must appear exactly once: an id that isn't theirs (or doesn't exist) is a
// 404, a missing or repeated one a 400. Sending the full order rather than one item's new
// neighbours keeps the server free of gap and precision bookkeeping, and a reorder made on a
// list that changed elsewhere (another device added an item) is refused instead of half
// applied.
exports.reorderTodos = handle('ReorderTodos', 'Error reordering your list', async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids)) throw badRequest('ids must be an array of to-do ids');
  if (new Set(ids).size !== ids.length) throw badRequest('ids must not repeat');

  const todos = await listFor(req.user._id);
  const byId = new Map(todos.map((todo) => [String(todo._id), todo]));
  if (ids.some((id) => !byId.has(id))) throw todoNotFound();
  if (ids.length !== todos.length) throw badRequest('ids must list every item in your list');

  const ordered = await renumber(req.user._id, ids.map((id) => byId.get(id)));
  res.status(200).json({ success: true, data: ordered });
});

// DELETE /api/todos/completed — remove every ticked item in one request. Replies with what is
// left and with what was removed (and where each one stood), so the client's Undo can put
// exactly those back in place.
exports.clearCompleted = handle('ClearCompleted', 'Error clearing completed items', async (req, res) => {
  const userId = req.user._id;
  const todos = await listFor(userId);
  const removed = todos
    .map(({ _id, text, done }, index) => ({ _id, text, done, index }))
    .filter(({ done }) => done);
  if (removed.length) await Todo.deleteMany({ userId, _id: { $in: removed.map(({ _id }) => _id) } });
  res.status(200).json({ success: true, data: todos.filter((todo) => !todo.done), removed });
});

const parseRestored = ({ text, done = false, index }) => {
  const item = { text: requireText(text), done, index };
  if (typeof done !== 'boolean') throw badRequest('done must be a boolean');
  if (!Number.isInteger(index) || index < 0) throw badRequest('index must be a whole number ≥ 0');
  return item;
};

// POST /api/todos/restore { items: [{ text, done?, index }] } — put removed items back (the
// Undo after a delete or a clear). Each lands at its `index` in the list; inserting them in
// ascending index order rebuilds the list as it was. They are new documents (new ids).
// Replies with the whole list and, in request order, the items it created.
exports.restoreTodos = handle('RestoreTodos', 'Error restoring the items', async (req, res) => {
  const { items } = req.body;
  if (!Array.isArray(items) || !items.length || items.length > MAX_TODOS) {
    throw badRequest('items must be a non-empty array');
  }
  const restored = items.map(parseRestored);

  const userId = req.user._id;
  const list = await listFor(userId);
  if (list.length + restored.length > MAX_TODOS) throw listFull();

  // Order -1 is no position in the list, so the renumbering writes every one of them.
  const created = await Todo.insertMany(restored.map(({ text, done }) => ({ userId, text, done, order: -1 })));
  restored
    .map(({ index }, i) => ({ index, todo: created[i] }))
    .sort((a, b) => a.index - b.index)
    .forEach(({ index, todo }) => list.splice(Math.min(index, list.length), 0, todo));
  await renumber(userId, list);

  res.status(201).json({ success: true, data: list, created });
});

exports.MAX_TODOS = MAX_TODOS;
