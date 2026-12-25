// drawn-bedroom.js: the race map of the big bedroom, drawn flat from above like a page of a picture book. 760 x 1380.
// roam: the Free Roam spot, on the floor just before race 1.
// nodes: where race 1..10 stands. Things are drawn around them and the paths, never under a button.
(function () {
  const MC = globalThis.MC, I = MC.ink, { box, dot, oval, path, line, rope, at, text, star, under, many } = I;
  const quilt = ['#ff9ac2', '#ffe08a', '#a9d8ff', '#b9ecb0', '#d6b8ff', '#ffb98a'];
  const art = () => {
    let s = '';
    // ---- floor and wall ----
    s += box(0, 0, 760, 1380, '#f6bf77', 0, { w: 0 }) + many(19, (i) => line(`M0 ${222 + i * 62}H760`, '#e5a559', 3)) + many(45, (i) => line(`M${(i * 211) % 760} ${222 + (i % 19) * 62}v62`, '#e5a559', 3));
    s += box(0, 0, 760, 178, '#8fdcec', 0, { w: 0 }) + many(10, (i) => box(i * 76 + 38, 0, 38, 178, '#7fd0e4', 0, { w: 0 }));
    const cloud = (x, y, k) => at(x, y, path('M-40 14C-56 14 -56 -8 -38 -8C-36 -26 -10 -30 -2 -16C10 -28 32 -20 30 -4C48 -6 50 14 36 14Z', '#fff', { w: 0 }), 0, k); s += cloud(262, 134, 0.8) + cloud(486, 60, 0.7) + cloud(300, 40, 0.6);
    s += box(-8, 176, 776, 22, '#ff8fb8', 0) + box(-8, 198, 776, 14, '#fff6e2', 0);
    // window with curtains
    s += box(46, 26, 150, 126, '#fff6e2', 8) + box(60, 40, 122, 98, '#bdeeff', 4) + dot(150, 70, 17, '#ffd84f') + path('M60 138V112C82 92 108 104 122 116C142 100 166 104 182 118V138Z', '#8bdc7a') + line('M121 40V138M60 88H182', '#fff6e2', 7) + path('M34 18H86C84 66 70 104 40 156H26Z', '#a78bff') + path('M208 18H156C158 66 172 104 202 156H216Z', '#a78bff') + rope('M22 18H220', '#ffd23f', 6);
    // chalkboard, picture and shelf
    s += box(356, 74, 122, 84, '#c98a4a', 8) + box(366, 84, 102, 64, '#2f9e6b', 4) + text(414, 112, '1+2=3', 25, '#fff') + line('M382 132l12 -8l12 8l12 -8l12 8', '#fff', 3) + star(449, 130, 9, '#ff9ac2', { w: 0 });
    s += box(540, 52, 62, 74, '#ffd23f', 6) + box(549, 61, 44, 56, '#4b3f8f', 3) + path('M571 68C582 78 581 96 577 106H565C561 96 560 78 571 68Z', '#fff', { w: 3 }) + dot(571, 86, 4.5, '#5ad1ff', { w: 2.5 });
    s += many(7, (i) => box(628 + i * 17, 84 - (i % 3) * 8, 15, 48 + (i % 3) * 8, ['#ff5a5f', '#ffd23f', '#3ddc97', '#5a8dff', '#ff9ac2', '#a78bff', '#ff9a4a'][i], 2, { w: 3.5 })) + box(616, 132, 146, 13, '#d98f4e', 4);
    // ---- along the back wall ----
    // drawers
    s += under(66, 322, 66, 12) + box(6, 214, 120, 104, '#28b9a4', 8) + many(3, (i) => box(17, 224 + i * 31, 98, 25, '#5fdcc8', 4, { w: 3.5 }) + dot(66, 236.5 + i * 31, 5, '#ffd23f', { w: 3 })) + at(40, 208, path('M-14 6L-10 -20H10L14 6Z', '#ff8a5c') + path('M0 -20C-20 -26 -22 -44 -18 -48C-6 -44 0 -34 0 -20C2 -38 10 -48 22 -50C22 -34 14 -24 0 -20Z', '#4fc46a', { w: 4 }));
    // desk, screen, lamp and chair
    s += under(258, 318, 106, 12) + box(160, 252, 14, 66, '#c47f3e', 3) + box(340, 252, 14, 66, '#c47f3e', 3) + box(150, 232, 214, 24, '#e6a35a', 6) + box(200, 174, 92, 52, '#4b4166', 6) + box(208, 181, 76, 38, '#6fe0ff', 3, { w: 3 }) + line('M216 209l14 -14l12 9l18 -16', '#fff', 4) + box(238, 224, 16, 9, '#4b4166', 2, { w: 3 }) + line('M326 230L316 204L336 184', '#ff5a5f', 7) + path('M322 176L352 190L338 204Z', '#ff5a5f') + box(168, 214, 24, 18, '#ffd23f', 3, { w: 3.5 }) + line('M174 214v-12M181 214v-16M187 214v-10', '#ff9ac2', 4);
    s += box(222, 278, 70, 14, '#ff6a4a', 4) + box(226, 292, 10, 40, '#d9482f', 2) + box(278, 292, 10, 40, '#d9482f', 2) + box(228, 262, 58, 18, '#ffd23f', 6);
    // basketball and rocket
    s += under(392, 312, 26, 7) + dot(392, 288, 25, '#ff8a3c') + line('M367 288H417M392 263V313M375 270C386 280 386 296 375 306M409 270C398 280 398 296 409 306', I.INK, 3);
    s += at(456, 268, under(0, 58, 34, 8) + path('M-18 26L-36 54L-14 46ZM18 26L36 54L14 46Z', '#2f8fe0') + path('M0 -66C24 -40 24 14 14 44H-14C-24 14 -24 -40 0 -66Z', '#fff6ea') + path('M0 -66C12 -53 17 -38 19 -24H-19C-17 -38 -12 -53 0 -66Z', '#ff4f5e') + dot(0, -2, 10, '#6fe0ff') + box(-10, 44, 20, 9, '#ffd23f', 3));
    // block castle
    s += at(590, 212, under(0, 88, 92, 10) + box(-84, 16, 34, 70, '#ffb98a', 3) + box(50, 16, 34, 70, '#a9d8ff', 3) + box(-50, 34, 100, 52, '#ffe08a', 3) + many(4, (i) => box(-50 + i * 26, 22, 18, 14, ['#ff9ac2', '#b9ecb0', '#d6b8ff', '#ff9ac2'][i], 2, { w: 3.5 })) + path('M-18 86V66C-18 46 18 46 18 66V86Z', '#8a5a3c') + path('M-90 16L-67 -22L-44 16Z', '#ff4f5e') + path('M44 16L67 -22L90 16Z', '#3a8dff') + dot(-67, 44, 7, '#5a3f8f', { w: 3 }) + dot(67, 44, 7, '#5a3f8f', { w: 3 }) + line('M-67 -22v-14', I.INK, 4) + path('M-67 -36l20 6l-20 7Z', '#ffd23f', { w: 3.5 }));
    // helter-skelter at the edge
    s += at(728, 232, under(0, 64, 40, 9) + path('M-20 -30H20L30 60H-30Z', '#fff6ea') + many(3, (i) => path(`M${-22 - i * 3} ${-10 + i * 24}L${23 + i * 3} ${-22 + i * 24}V${-12 + i * 24}L${-23 - i * 3} ${1 + i * 24}Z`, '#ff4f5e', { w: 3 })) + path('M-28 -28L0 -62L28 -28Z', '#ffd23f'));
    // ---- the middle ----
    // rug with a teddy and a beanbag
    s += oval(288, 640, 134, 92, '#ff8fc0') + oval(288, 640, 112, 74, '#ffd0e2', { w: 0 }) + oval(288, 640, 88, 57, '#ffd84f', { w: 0 }) + oval(288, 640, 62, 40, '#ff8fc0', { w: 0 }) + many(18, (i) => { const a = (i / 18) * 6.283; return line(`M${288 + Math.cos(a) * 138} ${640 + Math.sin(a) * 96}l${Math.cos(a) * 9} ${Math.sin(a) * 8}`, '#ff8fc0', 5); });
    s += at(238, 622, dot(-22, -44, 12, '#c98242') + dot(22, -44, 12, '#c98242') + oval(0, 24, 30, 31, '#c98242') + oval(-27, 16, 10, 17, '#c98242') + oval(27, 16, 10, 17, '#c98242') + oval(-17, 50, 15, 11, '#d9975a') + oval(17, 50, 15, 11, '#d9975a') + dot(0, -24, 30, '#d9975a') + oval(0, -14, 14, 11, '#ffe3bd', { w: 3 }) + dot(-11, -30, 4, I.INK, { w: 0 }) + dot(11, -30, 4, I.INK, { w: 0 }) + oval(0, -19, 5, 4, I.INK, { w: 0 }) + path('M-17 6L0 13L17 6V22L0 14L-17 22Z', '#ff4f5e', { w: 3.5 }));
    s += at(338, 684, under(0, 30, 48, 9) + path('M-46 20C-50 -14 -22 -38 0 -38C22 -38 50 -14 46 20C30 34 -30 34 -46 20Z', '#7a4fe0') + line('M0 -38C-16 -16 -18 8 -15 29M0 -38C16 -16 18 8 15 29', I.INK, 3.2) + dot(0, -38, 6, '#ffd23f', { w: 3.5 }));
    // brick city
    const brick = (x, y, w, h, c, d) => box(x, y, w, h, c, 4) + many(Math.floor(w / 24), (i) => dot(x + 14 + i * 23, y + 12, 6.5, d, { w: 3 }) + (h > 44 ? dot(x + 14 + i * 23, y + 34, 6.5, d, { w: 3 }) : ''));
    s += under(84, 706, 86, 12) + box(6, 520, 150, 184, '#9ade7c', 8) + path('M66 520H96V704H66Z', '#8f8fae', { w: 3.5 }) + line('M81 530V700', '#fff', 4, { dash: '14 13' }) + brick(12, 536, 48, 56, '#3ddc97', '#7df0bd') + brick(102, 530, 50, 50, '#ffd23f', '#ffe68a') + brick(10, 624, 50, 58, '#3a8dff', '#7db4ff') + brick(102, 606, 50, 58, '#ff4f5e', '#ff8a94') + box(20, 598, 32, 18, '#ffb98a', 3, { w: 3.5 }) + at(81, 676, box(-9, -14, 18, 28, '#ff8a3c', 5, { w: 3.5 }) + box(-6, -6, 12, 8, '#bdeeff', 2, { w: 0 }));
    // skateboard, letter blocks, xylophone
    s += at(520, 560, under(4, 20, 62, 10) + dot(-36, 17, 10, '#ffd23f') + dot(36, 17, 10, '#ffd23f') + path('M-64 -14C-56 -4 -50 0 -40 0H40C50 0 56 -4 64 -14C70 -8 60 15 42 15H-42C-60 15 -70 -8 -64 -14Z', '#5b3fc0') + line('M-24 7H24', '#5ad1ff', 5), -14);
    s += at(172, 494, box(-19, -19, 38, 38, '#ff9ac2', 5) + text(0, 10, 'B', 28, '#fff', { w: 5 }), -10) + at(212, 504, box(-17, -17, 34, 34, '#5ad1ff', 5) + text(0, 9, 'A', 25, '#fff', { w: 5 }), 9);
    s += at(716, 590, rope('M-46 -14L52 -26M-46 24L52 30', '#ffd9a0', 5) + many(6, (i) => box(-48 + i * 18, -30 + i * 1.5, 14, 64 - i * 3, ['#ff5a5f', '#ff9a4a', '#ffd23f', '#3ddc97', '#3a8dff', '#a78bff'][i], 4, { w: 3.5 })), -6);
    // drawings and crayons on the floor
    s += at(492, 806, box(-46, -36, 92, 72, '#fffdf4', 3) + path('M-20 24V0L4 -20L28 0V24Z', '#fff', { ink: '#ff5a5f', w: 4 }) + box(-1, 8, 11, 16, '#fff', 1, { ink: '#3a8dff', w: 3.5 }) + dot(-28, -19, 7, '#ffd23f', { w: 0 }) + line('M-36 29H38', '#3ddc97', 4), 8);
    const crayon = (x, y, c, r) => at(x, y, box(-22, -6, 36, 12, c, 3, { w: 3.5 }) + path('M14 -5L26 0L14 5Z', c, { w: 3.5 }) + line('M-13 -5V5M6 -5V5', '#fff', 2.5), r); s += crayon(552, 740, '#ff5a5f', 18) + crayon(520, 896, '#3a8dff', -38) + crayon(398, 376, '#3ddc97', 12);
    // ---- the front ----
    // paddling pool
    s += under(104, 1072, 96, 12) + oval(104, 990, 98, 80, '#3ab8ff') + oval(104, 984, 78, 61, '#ffe08a') + oval(104, 988, 70, 52, '#9be7ff') + star(104, 990, 26, '#ff8fc0', { w: 0 }) + many(3, (i) => line(`M${60 + i * 36} ${956 + (i % 2) * 62}q8 -7 16 0t16 0`, '#fff', 4)) + at(66, 1000, path('M-14 6C-14 -4 -2 -6 2 -2C0 -14 14 -16 16 -6L23 -3L15 0C17 12 -12 16 -14 6Z', '#ffd23f', { w: 3.5 }) + dot(9, -7, 2, I.INK, { w: 0 }));
    // notebook with a pencil
    s += at(286, 976, box(-54, -58, 112, 120, '#7a4fe0', 6) + box(-54, -62, 108, 118, '#28c3ad', 6) + box(-26, -42, 62, 30, '#fff6e2', 4, { w: 3.5 }) + line('M-16 -32H26M-16 -22H14', '#75506f', 3) + many(6, (i) => line(`M-61 ${-48 + i * 18}h14`, '#fff', 6) + line(`M-61 ${-48 + i * 18}h14`, I.INK, 2)) + at(8, 26, box(-34, -7, 54, 14, '#ffc629', 2, { w: 3.5 }) + path('M20 -7L36 0L20 7Z', '#ffe2bd', { w: 3.5 }) + box(-42, -7, 9, 14, '#ff8fb0', 2, { w: 3.5 }), -12), -5);
    // the bed
    s += under(676, 1186, 110, 12) + box(560, 776, 214, 404, '#c47f3e', 12) + box(572, 788, 200, 380, '#fff6e2', 10); { const c = 47; s += many(24, (i) => { const x = 574 + (i % 4) * c, y = 790 + Math.floor(i / 4) * c, k = quilt[(i * 5 + Math.floor(i / 4)) % 6]; return box(x, y, c, c, k, 0, { w: 0 }) + line(`M${x + 6} ${y + 6}h${c - 12}v${c - 12}h${12 - c}Z`, '#fff', 2.2, { dash: '6 6', o: 0.8 }); }); }
    s += path('M572 1072H772V788H572Z', 'none') + path('M572 1056C606 1044 640 1064 676 1054C706 1046 740 1062 772 1054V1086C740 1094 706 1078 676 1086C640 1096 606 1076 572 1088Z', '#ffffff') + path('M592 1106C618 1098 654 1098 672 1106C678 1122 678 1140 672 1154C654 1162 618 1162 592 1154C586 1140 586 1122 592 1106Z', '#a9d8ff') + path('M690 1106C710 1098 750 1098 772 1104V1156C750 1162 710 1162 690 1154C684 1140 684 1122 690 1106Z', '#ffd0e2');
    // toy road with a car
    s += line('M-20 1248C80 1206 150 1260 240 1228C330 1196 400 1240 548 1316', I.INK, 48) + line('M-20 1248C80 1206 150 1260 240 1228C330 1196 400 1240 548 1316', '#ff8a3c', 39) + line('M-20 1248C80 1206 150 1260 240 1228C330 1196 400 1240 548 1316', '#fff6e2', 4, { dash: '18 16' }) + at(176, 1236, box(-28, -15, 56, 30, '#3a8dff', 9) + box(-10, -11, 24, 22, '#bdeeff', 4, { w: 3.5 }) + dot(25, -8, 3, '#ffe68a', { w: 0 }) + dot(25, 8, 3, '#ffe68a', { w: 0 }), -8);
    // shoes and ball
    for (const [x, r] of [[236, -10], [278, 6]]) s += at(x, 1112, path('M-15 -30C-15 -44 15 -44 15 -30V24C15 40 -15 40 -15 24Z', '#ff4f5e') + path('M-15 -28C-15 -44 15 -44 15 -28C8 -22 -8 -22 -15 -28Z', '#fff6e2') + line('M-8 -12H8M-8 -3H8M-8 6H8', '#fff', 4) + oval(0, 22, 9, 9, '#4b4166', { w: 3 }), r);
    s += at(512, 1150, dot(0, 0, 27, '#ffd23f') + path('M0 -27C-13 -10 -13 10 0 27C13 10 13 -10 0 -27Z', '#ff5a7a', { w: 3.5 }) + line('M-27 0C-14 4 14 4 27 0', I.INK, 3.5));
    s += at(330, 1312, box(-52, -26, 104, 60, '#a78bff', 6) + star(-22, 4, 13, '#ffd23f', { w: 3.5 }) + star(22, 4, 13, '#ff9ac2', { w: 3.5 })) + at(60, 1322, path('M-34 40L-26 -14H26L34 40Z', '#ff8a5c') + path('M0 -14C-34 -22 -44 -48 -40 -58C-16 -54 -2 -36 0 -14C2 -40 20 -58 42 -60C44 -36 26 -20 0 -14Z', '#4fc46a'));
    return s;
  };
  // bends: how far the path between two buttons bows to its side (in units), by '<from>-<to>'
  MC.DRAWN = MC.DRAWN || {}; MC.DRAWN.bedroom = { w: 760, h: 1380, edge: '#e5a559', roam: [392, 1122], nodes: [[445, 960], [288, 828], [445, 672], [286, 446], [492, 432], [656, 364], [112, 806], [646, 700], [98, 414], [652, 528]], bends: { '0-1': 16, '1-2': -22, '2-3': 26, '3-4': 34, '4-5': 26, '5-6': 18, '2-7': 26, '3-8': -26, '4-9': 22, '5-10': 22 }, art };
})();
