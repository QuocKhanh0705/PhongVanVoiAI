// Hiện Markdown không tin cậy: marked rồi DOMPurify. Chặn ảnh và nhúng để trang không gửi request ra tên miền khác.
import { marked } from 'marked';
import DOMPurify from 'dompurify';

let hooked = false;

export function renderMarkdown(md: string): string {
  if (!hooked) {
    DOMPurify.addHook('afterSanitizeAttributes', (node) => {
      if (node.tagName === 'A') {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
      }
    });
    hooked = true;
  }
  const html = marked.parse(md, { async: false, gfm: true, breaks: false });
  return DOMPurify.sanitize(html, {
    FORBID_TAGS: ['img', 'picture', 'source', 'video', 'audio', 'iframe', 'object', 'embed', 'style', 'link', 'form', 'input', 'button', 'svg', 'math'],
    FORBID_ATTR: ['style', 'srcset', 'background', 'poster'],
  });
}
