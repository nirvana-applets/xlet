# 🦉 x-applet-rebuild · timeline-interactions

- Goal. Keep tab navigation and nested sheets usable while lists update.
- Changes. Keep shared tab chrome, scope account rows, recognize complete empty lists, trigger paging near the end, press post whitespace and show pressed feedback. Animate the refresh indicator independently. Route hashtags through search and keep the existing Chat thread and Setup callers.
- Decision. Unimplemented URLs use the existing unavailable fallback. One leave guard dispatches to the top panel. Follow updates release busy state after errors.
- Verification. Revision 186 passed static checks and phone navigation through a post, Back and Profile Media. Additional cases remain listed in current.
