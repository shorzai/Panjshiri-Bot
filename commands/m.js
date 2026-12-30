import menu2 from './menu2.js';

export default async function m(sock, from, body, message, args = []) {
  return menu2(sock, from, body, message, args);
}
