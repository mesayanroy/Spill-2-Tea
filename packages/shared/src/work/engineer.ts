import type { Task } from './types';

const order = (id: string, title: string, prompt: string, items: string[], why: string): Task => ({ id, kind: 'order', title, prompt, items, why });
const bug = (id: string, title: string, prompt: string, items: string[], answer: string, why: string): Task => ({ id, kind: 'pick', title, prompt, items, answer, why, code: true });
const pick = (id: string, title: string, prompt: string, items: string[], why: string): Task => ({ id, kind: 'pick', title, prompt, items, answer: items[0]!, why });

/** Imported by the server only, so the answers never reach a browser. */
export const ENGINEER: readonly Task[] = [
  order('binary_search', 'Put the steps in order', 'Binary search in a sorted list.', [
    'Set low to the first index and high to the last', 'Look at the item halfway between low and high', 'If it is the one you want, return its index',
    'If it is too small, move low just past it; if too big, move high just before it', 'Repeat while low is not past high', 'Return "not found"',
  ], 'Each pass throws away half of what is left.'),
  order('merge_sort', 'Put the steps in order', 'Merge sort.', [
    'If the list has one item or none, it is already sorted', 'Split the list into two halves', 'Sort the left half and the right half the same way',
    'Compare the front items of both halves and take the smaller', 'When one half is empty, append the rest of the other',
  ], 'Sorting happens on the way back up, in the merge.'),
  order('bfs', 'Put the steps in order', 'Shortest path in a grid, by breadth-first search.', [
    'Put the start in a queue and mark it as seen', 'Take the item at the front of the queue', 'If it is the goal, walk back through the parents',
    'Add each unseen neighbour to the back, and remember its parent', 'Repeat until the queue is empty',
  ], 'A queue visits everything one step away before anything two steps away.'),
  order('deploy', 'Put the steps in order', 'Change a column that a live service is reading.', [
    'Add the new column beside the old one', 'Deploy code that writes to both columns', 'Copy the old rows into the new column',
    'Deploy code that reads the new column', 'Stop writing the old column, then drop it',
  ], 'At every moment the running code and the table agree with each other.'),
  bug('off_by_one', 'Find the line with the bug', 'It should add up every number in the list.', [
    'function sum(numbers) {', '  let total = 0;', '  for (let i = 0; i <= numbers.length; i++) {', '    total += numbers[i];', '  }', '  return total;', '}',
  ], '  for (let i = 0; i <= numbers.length; i++) {', 'The last pass reads one past the end. Use < instead of <=.'),
  bug('shared_default', 'Find the line with the bug', 'Every call should start with an empty basket. Calls seem to share one.', [
    'def add_item(item, basket=[]):', '    basket.append(item)', '    return basket',
  ], 'def add_item(item, basket=[]):', 'The default list is made once and reused by every call.'),
  bug('missing_await', 'Find the line with the bug', 'The page says "undefined" where the name should be.', [
    'async function greet(id) {', '  const user = loadUser(id);', '  const el = document.querySelector("h1");', '  el.textContent = user.name;', '}',
  ], '  const user = loadUser(id);', 'loadUser returns a promise. Without await, user is not the user yet.'),
  bug('sql_join', 'Find the line with the bug', 'It should list all customers, also those who never ordered.', [
    'SELECT c.name, COUNT(o.id)', 'FROM customers c', 'LEFT JOIN orders o ON o.customer_id = c.id', "WHERE o.status = 'paid'", 'GROUP BY c.name;',
  ], "WHERE o.status = 'paid'", 'The WHERE drops rows where o is empty. Move the condition into the ON.'),
  order('request', 'Connect the blocks', 'A photo upload, from phone to feed.', [
    'Phone app', 'Load balancer', 'Upload service', 'Private file storage', 'Queue', 'Worker that makes thumbnails', 'Feed',
  ], 'The slow work waits in a queue, so the phone does not have to.'),
  pick('cache', 'Choose the missing block', 'One product page is read ten thousand times a minute and changes once a day. The database is struggling. What goes in front of it?', [
    'A cache that expires when the product changes', 'A second copy of the web server', 'A longer database timeout', 'A queue for all reads',
  ], 'Reads that repeat should not reach the database at all.'),
  order('abstract', 'Draft the abstract', 'Put the sentences of a research abstract in order.', [
    'Long video calls drain people, and it is unclear why.', 'We ask whether seeing your own face plays a part.', 'Sixty volunteers held daily calls for two weeks, half of them without a self-view.',
    'The group without a self-view reported less tiredness by the end of the day.', 'We suggest that call software hides the self-view by default.',
  ], 'Problem, question, method, result, meaning.'),
  pick('claim', 'Tighten the abstract', 'A study of 24 students found that those who slept more recalled more words. Which last sentence is honest?', [
    'In this small group, longer sleep went together with better recall.', 'Sleep doubles human memory.', 'This proves that sleep causes good memory.', 'Everyone should sleep nine hours before an exam.',
  ], 'Twenty-four people can show a link. They cannot prove a cause.'),
];
