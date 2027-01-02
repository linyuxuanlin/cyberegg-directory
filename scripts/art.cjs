// Original axonometric machining drawing. Build once, no runtime or remote assets.
function part() {
 const bore=(x,y,r)=>`<g transform="translate(${x} ${y}) scale(1 .49)">
 <circle r="${r}" fill="#bdb8ac"/><path d="M-${r-1} 4Q0 -10 ${r-1} 4" fill="none"/>
 <ellipse cy="2" rx="${r-4}" ry="${r-3}" fill="#373531"/>
 </g>`;
 return `<g stroke="#35332e" stroke-width="1.15" stroke-linejoin="round">
 <path d="M10 51L92 10L181 54V78L100 119L10 74Z" fill="#e0dcd2"/>
 <path d="M10 51L100 96V119L10 74Z" fill="url(#hatch)"/>
 <path d="M100 96L181 54V78L100 119Z" fill="#c2bdb2"/>
 <path d="M10 51L92 10L181 54L100 96Z" fill="#faf8f3"/>
 <path d="M10 55L100 100L181 58M10 70L100 115L181 74" fill="none" opacity=".5"/>
 ${bore(35,51,9)}${bore(155,54,9)}${bore(92,23,8)}${bore(100,82,8)}
 <path d="M55 38V52A40 20 0 0 0 135 52V38Z" fill="url(#hatch)"/>
 <path d="M55 38V52A40 20 0 0 0 135 52V38Z" fill="url(#shade)"/>
 <ellipse cx="95" cy="38" rx="40" ry="20" fill="#fffdf7"/>
 <ellipse cx="95" cy="38" rx="36" ry="18" fill="#ffcc00"/>
 ${bore(95,38,22)}
 <path d="M95 2V73M39 38H150" stroke-dasharray="9 3 2 3" stroke-width=".65"/>
 <g fill="#47443c" transform="translate(33 73) skewY(26)"><circle r="4"/><circle cx="42" r="4"/></g>
 </g>`;
}
// PCB drawn in board coordinates and projected onto the same axes as the mill drawing.
function board(){
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const leads=repeat(8,i=>`<path transform="translate(${i*5} ${i*2.5})" d="M0 0v5l-6 3v4l-5 2 3 1.5 5-2.5V9l6-3v-5Z" fill="#f8f7e9" stroke="#162d2a" stroke-width=".85"/>`);
 const pad=(x,y)=>`<circle cx="${x}" cy="${y}" r="6" fill="#ffd14d"/><circle cx="${x}" cy="${y}" r="3.3" fill="#163832"/>`;
 const traces=repeat(6,i=>`<path transform="translate(${4*i} 0)" d="M25 64v17l-10 10v13" stroke="#7bc3a1" stroke-width="1.6"/>`);
 return `<g stroke="#183e37" stroke-width="1.2" stroke-linejoin="round">
 <path d="M227 81L345 22L425 62V69L307 128L227 88Z" fill="#173b35"/>
 <path d="M227 81L307 121V128L227 88Z" fill="#549c83"/>
 <g transform="matrix(1 .5 -1 .5 345 22)">
 <path d="M0 0H80V118H0Z" fill="#137460"/>
 <path d="M2 2H78V116H2Z" stroke="#b6dbbd" stroke-width=".9"/>
 <path d="M6 32H20L35 47M6 36H18L33 51M6 40H16L31 55M62 55H73V87L62 98H49" stroke="#7bc3a1" stroke-width="1.6"/>
 ${traces}
 ${pad(9,9)}${pad(71,9)}${pad(9,109)}${pad(71,109)}
 ${repeat(9,i=>`<rect x="${18+5*i}" y="104" width="3.7" height="14" rx=".8" fill="#ffcc32" stroke="none"/>`)}
 ${repeat(5,i=>`<circle cx="71" cy="${25+i*6}" r="2.4" fill="#fbc344"/>`)}
 <path d="M14 25H65V82H14Z" stroke="#faffdc" stroke-width=".9"/>
 <path d="M44 88h11m-11 4h11m-11 4h11M6 83v11m3-11v11" stroke="#e7f9de" stroke-width="1.5"/>
 <path d="M11 39h57v44H11Z" fill="#062b24" opacity=".42" stroke="none"/>
 </g>
 <path d="M254 68L309 95L364 68V58L309 31L254 58Z" stroke="none" fill="#0c443e" opacity=".5"/>
 <g transform="translate(268 60)">${leads}</g><g transform="translate(350 60) scale(-1 1)">${leads}</g>
 <path d="M260 49L309 25L358 49V60L309 85L260 60Z" fill="#102c29"/>
 <path d="M260 49L309 25L358 49L309 74Z" fill="#344744"/>
 <path d="M265 49L309 28L353 49L309 71Z" stroke="#536863"/>
 <path d="M309 75V84" stroke="#98aca0"/>
 <ellipse cx="275" cy="49" rx="3" ry="1.6" fill="#ffe161" stroke="none"/>
 <g transform="matrix(1 .5 -1 .5 310 41)" fill="#ebece2" stroke="none">
 <path d="M9 0C4 0 0 8 0 12C0 22 18 22 18 12C18 8 14 0 9 0Z"/>
 <path d="M4 10h10M9 5v10" stroke="#344744" stroke-width="2"/>
 </g>
 <path d="M309 25V11L323 4H378" stroke-width=".9"/>
 <circle cx="378" cy="4" r="2" fill="#173b35"/>
 </g>`;
}

function drawing(international=false){
 const pins=Array.from({length:6},(_,i)=>`<path transform="translate(${i*6} ${3*i})" d="M0 0v5l-6 3v3l-3-1V6l6-3v-5Z" fill="#fffdf7"/>`).join('');
 return `<svg class="drawing" viewBox="0 0 430 132" fill="none" aria-hidden="true">
 <defs>
 <pattern id="hatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><rect width="3" height="3" fill="#eeeae1"/><path d="M0 0v3" stroke="#777268" stroke-width=".85"/></pattern>
 <linearGradient id="shade"><stop stop-color="#222" stop-opacity=".35"/><stop offset=".27" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#222" stop-opacity=".43"/></linearGradient>
 </defs>
 <g stroke="#918d84" stroke-width=".7"><path d="M0 72L138 3M13 40L195 131M55 130L297 9M357 129L426 94M281 5L430 80M23 78L113 123M21 74L25 82M111 119L115 127M20 69L46 56M105 126L140 109M135 14H384M52 103H418" stroke-dasharray="3 3"/>
 <path d="M15 85L105 130M12 80L18 90M102 125L108 135M230 118V24H345M226 28L234 20M341 28L349 20M344 83H422"/></g>
 <g transform="translate(28 1)">${part()}</g>
 ${international?board():`<g stroke="#383630" stroke-linejoin="round" transform="translate(207 12)">
 <path d="M0 78L91 32L151 62L60 108L0 78V83L60 113L151 67V62M60 108V113" fill="#bcb7ad"/>
 <path d="M0 78L91 32L151 62L60 108Z" fill="#f5f2eb"/>
 <path d="M12 78L52 58H68L80 52M18 81L56 62H72L84 56M24 84L60 66H76L88 60M49 95L75 82H90L120 67M55 98L79 86H94L125 70M61 101L83 90H98L130 74" stroke-width="1.2"/>
 <g transform="translate(42 59)">${pins}</g><g transform="translate(126 60) scale(-1 1)">${pins}</g>
 <path d="M34 46L80 23L132 49V60L86 83L34 57Z" fill="#272623"/><path d="M34 46L80 23L132 49L86 72Z" fill="#4a4842"/>
 <circle cx="54" cy="46" r="3" fill="#fffef9"/><path d="M86 72V83" stroke="#f5f1ea"/>
 <g stroke-width=".8"><path d="M84 21V7L98 0H147"/><circle cx="147" r="2" fill="#35332e"/><circle cx="84" cy="21" r="2"/></g>
 </g>`}</svg>`;
}
const paths={
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
 all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 CNC:'M4 13l8-4 8 4v5l-8 4-8-4zM4 13l8 4 8-4M12 17v5M9 2v4l3 3 3-3V2z',
 PCB:'M3 3h18v18H3zM7 3v5l4 4M16 21v-5l-3-3M16 7h1v1h-1zM7 16h1v1H7z',
 FPC:'M3 6h12a5 5 0 0 1 0 10H8m13 3H8a5 5 0 0 1 0-10h7M3 3v6m18 7v6',
 '3D':'M12 2l9 5-9 5-9-5zM3 12l9 5 9-5M3 17l9 5 9-5',
 SMT:'M3 4h18v16H3zM7 8h4v4H7zM15 8h2m-2 4h2M7 16h10',
 Components:'M5 5h14v14H5zM9 9h6v6H9zM9 5V2m6 3V2M9 22v-3m6 3v-3M5 9H2m3 6H2m20-6h-3m3 6h-3',
 Materials:'M3 3h7v15a3.5 3.5 0 1 1-7 0zM10 9l5-5 5 5-10 10M15 14h6v7H7m-1-4h1',
 Kits:'M3 8h18v12H3zM8 8V4h8v4M3 13h18M10 12v3h4v-3',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zm-2 5 6 6',
 filter:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zm6 10h4v4h-4z',
 next:'M5 12h14m-6-6 6 6-6 6',outside:'M6 18 18 6M7 6h11v11',
 bookmark:'M6 4h12v16l-6-4-6 4z',down:'M6 9l6 6 6-6',
 book:'M5 3h14v18H5zM9 3v18m3-13h4m-4 4h3'
};
const glyph=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
module.exports={drawing,glyph};
