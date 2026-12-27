import test from 'node:test';
import assert from 'node:assert/strict';
import {
    embedUrl, isDuration, parseVideoId, spokenDuration, thumbnailUrl, watchUrl,
} from '../assets/js/youtube.js';

const ID = 'dQw4w9WgXcQ';

test('todas las formas de un enlace de YouTube dan el mismo identificador', () => {
    for (const text of [
        ID,
        `  ${ID}\n`,
        `https://www.youtube.com/watch?v=${ID}`,
        `http://youtube.com/watch?v=${ID}`,
        `youtube.com/watch?v=${ID}`,
        `www.youtube.com/watch?v=${ID}`,
        `https://www.youtube.com/watch?app=desktop&v=${ID}&t=42s&list=PL1234567890`,
        `https://m.youtube.com/watch?v=${ID}#t=30`,
        `https://music.youtube.com/watch?v=${ID}`,
        `https://youtu.be/${ID}`,
        `youtu.be/${ID}`,
        `https://youtu.be/${ID}?si=AbCdEfGhIjK&t=10`,
        `https://www.youtube.com/shorts/${ID}`,
        `https://youtube.com/shorts/${ID}?feature=share`,
        `https://www.youtube.com/embed/${ID}`,
        `https://www.youtube.com/embed/${ID}?start=5`,
        `https://www.youtube.com/live/${ID}`,
        `https://www.youtube.com/v/${ID}`,
        `https://www.youtube-nocookie.com/embed/${ID}`,
        `HTTPS://WWW.YOUTUBE.COM/watch?v=${ID}`,
    ]) assert.equal(parseVideoId(text), ID, text);
    assert.equal(parseVideoId('https://youtu.be/a-_b-_c-_d0'), 'a-_b-_c-_d0');
});

test('lo que no es un video de YouTube se rechaza', () => {
    for (const text of [
        '', '   ', null, undefined, 'hola',
        // identificadores mal copiados
        'dQw4w9WgXc', 'dQw4w9WgXcQQ', 'dQw4w9WgXc!', 'https://youtu.be/dQw4w9WgXc', `https://youtu.be/${ID}Q`,
        'https://www.youtube.com/watch', 'https://www.youtube.com/watch?v=', 'https://www.youtube.com/watch?v=<script>',
        // de YouTube, pero no son un video
        'https://www.youtube.com/', 'https://www.youtube.com/@canal', 'https://www.youtube.com/playlist?list=PL1234567890',
        'https://www.youtube.com/embed/videoseries?list=PL1234567890', 'videoseries',
        // dominios que se parecen
        `https://youtube.com.sitio.example/watch?v=${ID}`, `https://notyoutube.com/watch?v=${ID}`, `https://youtu.be.sitio.example/${ID}`,
        `https://sitio.example/watch?v=${ID}`, `https://sitio.example/?u=https://youtu.be/${ID}`, `https://sitio.example/youtu.be/${ID}`,
        `https://www.youtube.com@sitio.example/watch?v=${ID}`, `https://www.youtube.com:pass@sitio.example/embed/${ID}`,
        `https://usuario@www.youtube.com/watch?v=${ID}`, `https://www.youtube.com:8443/watch?v=${ID}`, `https://yоutube.com/watch?v=${ID}`,
        `https://sitio.example\\@www.youtube.com/watch?v=${ID}`,
        // otros protocolos y código pegado
        `javascript:alert(1)//youtu.be/${ID}`, `data:text/html,https://youtu.be/${ID}`, `ftp://youtube.com/watch?v=${ID}`,
        `<iframe src="https://www.youtube.com/embed/${ID}"></iframe>`, `https://youtu.be/${ID}" onload="x`,
    ]) assert.equal(parseVideoId(text), null, String(text));
});

test('las direcciones solo se arman con un identificador válido', () => {
    assert.equal(thumbnailUrl(ID), `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
    assert.equal(embedUrl(ID), `https://www.youtube-nocookie.com/embed/${ID}?rel=0&autoplay=1`);
    assert.equal(watchUrl(ID), `https://www.youtube.com/watch?v=${ID}`);
    for (const url of [thumbnailUrl, embedUrl, watchUrl]) {
        assert.throws(() => url('../../../../x'), TypeError);
        assert.throws(() => url(`${ID}\n`), TypeError);
    }
});

test('la duración se escribe como en YouTube y se lee con palabras', () => {
    for (const text of ['6:40', '0:59', '12:05', '1:02:30']) assert.ok(isDuration(text), text);
    for (const text of ['', '640', '6:4', '6:60', '6.40', '1:2:30', ' 6:40', '6:40\n']) assert.ok(!isDuration(text), text);
    assert.equal(spokenDuration('6:40'), '6 minutos y 40 segundos');
    assert.equal(spokenDuration('1:01:00'), '1 hora y 1 minuto');
    assert.equal(spokenDuration('1:02:30'), '1 hora, 2 minutos y 30 segundos');
    assert.equal(spokenDuration('5:00'), '5 minutos');
});
