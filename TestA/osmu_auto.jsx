// osmu_auto.jsx  (v1.3 · 도우미 전용, 직접 실행하지 않아도 돼요)
// v1.3: "#src 가로x세로" 줄 = 만들 배너가 없는 대표. 1단계에서 그 대표 원본 미리보기 JPG만 만들어 검수 화면에 보여 줌
// v1.2: 대표 PSD를 master/<기획전 이름> 폴더에서만 찾음 (기획전 이름 = 대시보드 파일의 #prefix 줄)
// v1.1: 대표마다 report.txt 가 덮어써지던 것을, 이번 실행의 대표 전부를 한 파일에 모아 씀
// osmu_helper.ps1 이 다운로드 폴더에서 대시보드 파일(작업 계획 / OK 목록)을 보면 이 스크립트를 포토샵에 보내요.
//  1) 같은 폴더의 osmu_job.txt 를 읽음 (mode=1 이면 1단계, 2 이면 2단계, file=대시보드 파일 경로)
//  2) 파일에 적힌 대표 사이즈(@가로x세로)마다, 그 기획전 폴더의 PSD 중 크기가 같은 걸 찾아 열고
//  3) resize_from_pc.jsx 를 창 없이 실행 (배치 계산은 resize_from_pc.jsx 그대로)
//  4) 진행 상황을 variations/osmu_status.js 에 써서 대시보드가 보여 줌
#target photoshop
(function () {
    var here = File($.fileName).parent;
    var vdir = new Folder(here + '/variations'); if (!vdir.exists) vdir.create();
    var st = { job: '', state: 'running', mode: 0, file: '', started: now(), ended: '', steps: [], msgs: [] };
    var saveDD = app.displayDialogs;

    function now() { var d = new Date(); function z(n) { return (n < 10 ? '0' : '') + n; } return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()); }
    function q(x) { return '"' + String(x).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/</g, '\\u003c').replace(/\r?\n/g, '\\n').replace(/\r/g, '') + '"'; }
    function arr(a) { var o = []; for (var i = 0; i < a.length; i++) o.push(q(a[i])); return '[' + o.join(',') + ']'; }
    function writeSt() {
        var sp = [];
        for (var i = 0; i < st.steps.length; i++) {
            var p = st.steps[i];
            sp.push('{"rep":' + q(p.rep) + ',"psd":' + q(p.psd) + ',"state":' + q(p.state) + ',"n":' + (p.n || 0) + ',"lines":' + (p.lines || 0) + ',"errs":' + (p.errs || 0) + ',"msgs":' + arr(p.msgs) + '}');
        }
        var f = new File(vdir + '/osmu_status.js'); f.encoding = 'UTF-8'; f.open('w');
        f.write('window.OSMU_STATUS={"t":' + new Date().getTime() + ',"job":' + q(st.job) + ',"state":' + q(st.state) + ',"mode":' + st.mode + ',"file":' + q(st.file) + ',"started":' + q(st.started) + ',"ended":' + q(st.ended) + ',"steps":[' + sp.join(',') + '],"msgs":' + arr(st.msgs) + '};');
        f.close();
    }
    function readText(f) { try { if (!f.exists) return ''; f.encoding = 'UTF-8'; f.open('r'); var s = f.read(); f.close(); return s.replace(/^\uFEFF/, ''); } catch (e) { return ''; } }
    // PSD 머리말에서 크기 읽기 (열지 않고): 14바이트부터 세로 4바이트, 가로 4바이트
    function psdSize(f) {
        try {
            f.encoding = 'BINARY'; f.open('r');
            var sig = f.read(4); f.seek(14);
            function u32() { var v = 0; for (var i = 0; i < 4; i++) v = v * 256 + f.readch().charCodeAt(0); return v; }
            var h = u32(), w = u32(); f.close();
            if (sig != '8BPS') return null;
            return { w: w, h: h };
        } catch (e) { try { f.close(); } catch (_) {} return null; }
    }
    function finish(state) {
        st.state = state; st.ended = now(); writeSt();
        $.global.OSMU_AUTO = null; app.displayDialogs = saveDD;
    }

    try {
        // 1) 작업 내용
        var job = readText(new File(here + '/osmu_job.txt')).split(/\r?\n/), J = {};
        for (var i = 0; i < job.length; i++) { var m = job[i].match(/^(\w+)=(.*)$/); if (m) J[m[1]] = m[2]; }
        st.job = J.id || ''; st.mode = +J.mode || 0; st.file = J.file || '';
        if (!(st.mode == 1 || st.mode == 2) || !st.file) { st.msgs.push('osmu_job.txt 내용이 비어 있거나 잘못됐어요.'); finish('error'); return; }
        var jf = new File(st.file);
        if (!jf.exists) { st.msgs.push('대시보드 파일을 못 찾았어요: ' + st.file); finish('error'); return; }
        writeSt();

        // 2) 파일에 나온 대표 사이즈 (나온 순서대로)
        var lines = readText(jf).split(/\r?\n/), reps = [], seenR = {}, cnt = {}, promo = '', srcOnly = [];
        for (var k = 0; k < lines.length; k++) {
            var pm = lines[k].match(/^#prefix\s+([A-Za-z0-9_-]+)\s*$/); if (pm) { promo = pm[1]; continue; }
            var so = lines[k].match(/^#src\s+(\d+)x(\d+)\s*$/); if (so) { if (st.mode == 1) srcOnly.push({ w: +so[1], h: +so[2], key: so[1] + 'x' + so[2] }); continue; }
            var mm = lines[k].match(/@(\d+)x(\d+)\s*$/); if (!mm || /^\s*#/.test(lines[k])) continue;
            var key = mm[1] + 'x' + mm[2];
            if (!seenR[key]) { seenR[key] = 1; reps.push({ w: +mm[1], h: +mm[2], key: key }); cnt[key] = 0; }
            cnt[key]++;
        }
        if (!reps.length && !srcOnly.length) { st.msgs.push('파일에 만들 배너가 없어요.'); finish('error'); return; }

        // 기획전 폴더의 PSD 크기 목록
        if (!promo) { st.msgs.push('대시보드 파일에 기획전 이름(#prefix)이 없어요.'); finish('error'); return; }
        var pdir = new Folder(here + '/master/' + promo), where = 'master/' + promo + ' 폴더';
        var psds = !pdir.exists ? [] : pdir.getFiles(function (f) { return f instanceof File && /\.psd$/i.test(decodeURI(f.name)); }), bySize = {};
        for (var p = 0; p < psds.length; p++) {
            var z = psdSize(psds[p]); if (!z) continue;
            var kk = z.w + 'x' + z.h; (bySize[kk] = bySize[kk] || []).push(psds[p]);
        }
        for (var r = 0; r < reps.length; r++) {
            var c = bySize[reps[r].key] || [], pick = null;
            for (var ci = 0; ci < c.length; ci++) if (!pick || c[ci].modified > pick.modified) pick = c[ci];
            reps[r].file = pick;
            st.steps.push({ rep: reps[r].key, psd: pick ? decodeURI(pick.name) : '', state: pick ? 'wait' : 'nopsd', lines: cnt[reps[r].key], msgs: c.length > 1 ? ['크기가 같은 PSD가 ' + c.length + '개라서 가장 최근에 저장한 ' + decodeURI(pick.name) + '을 썼어요.'] : (pick ? [] : [where + '에 ' + reps[r].key + ' 크기 PSD가 없어요.']) });
        }
        writeSt();

        // 2-1) 만들 배너가 없는 대표: 원본 미리보기 JPG만 (다른 대표보다 먼저 → 마지막 대표가 검수 목록을 다시 만들 때 같이 들어감)
        if (srcOnly.length) {
            app.displayDialogs = DialogModes.NO;
            var pv = new Folder(vdir + '/preview'); if (!pv.exists) pv.create();
            for (var so2 = 0; so2 < srcOnly.length; so2++) {
                var sr = srcOnly[so2], sc = bySize[sr.key] || [], sp2 = null;
                for (var sj = 0; sj < sc.length; sj++) if (!sp2 || sc[sj].modified > sp2.modified) sp2 = sc[sj];
                if (!sp2) { st.msgs.push(where + '에 ' + sr.key + ' 크기 PSD가 없어서 그 대표 원본 미리보기는 못 만들었어요.'); continue; }
                var sd = null, sop = false, tmp = null;
                for (var d0 = 0; d0 < app.documents.length; d0++) { try { if (app.documents[d0].fullName.fsName == sp2.fsName) sd = app.documents[d0]; } catch (e) {} }
                try {
                    if (!sd) { sd = app.open(sp2); sop = true; }
                    app.activeDocument = sd;
                    tmp = sd.duplicate(promo + '_src_tmp', true); app.activeDocument = tmp;
                    if (tmp.mode != DocumentMode.RGB) tmp.changeMode(ChangeMode.RGB);
                    if (tmp.bitsPerChannel != BitsPerChannelType.EIGHT) tmp.bitsPerChannel = BitsPerChannelType.EIGHT;
                    var jo = new ExportOptionsSaveForWeb(); jo.format = SaveDocumentType.JPEG; jo.quality = 60; jo.optimized = true;
                    tmp.exportDocument(new File(pv + '/' + promo + '__src_' + sr.key + '.jpg'), ExportType.SAVEFORWEB, jo);
                    st.msgs.push(sr.key + ' 대표는 만들 배너가 없어서 원본 미리보기만 만들었어요 (' + decodeURI(sp2.name) + ').');
                } catch (e) { st.msgs.push(sr.key + ' 대표 원본 미리보기를 못 만들었어요: ' + e); }
                if (tmp) { try { tmp.close(SaveOptions.DONOTSAVECHANGES); } catch (e) {} }
                if (sop && sd) { try { sd.close(SaveOptions.DONOTSAVECHANGES); } catch (e) {} }
                writeSt();
            }
        }

        // 3) 대표마다 실행
        var main = new File(here + '/resize_from_pc_v1.0.jsx');
        if (!main.exists) { st.msgs.push('resize_from_pc_v1.0.jsx 가 이 폴더에 없어요.'); finish('error'); return; }
        app.displayDialogs = DialogModes.NO;
        var bad = 0, merged = [];
        // resize_from_pc 는 대표마다 report.txt 를 새로 씀 (1단계: variations/preview, 2단계: variations) → 대표마다 읽어 모아 둠
        var repFile = new File(vdir + (st.mode == 1 ? '/preview/report.txt' : '/report.txt'));
        for (var s = 0; s < reps.length; s++) {
            var step = st.steps[s];
            if (!reps[s].file) { bad++; merged.push('=== ' + reps[s].key + ' 대표 ===\n' + where + '에 ' + reps[s].key + ' 크기 PSD가 없어서 건너뛰었어요.'); continue; }
            var t0 = new Date().getTime();
            step.state = 'run'; writeSt();
            var doc = null, opened = false;
            for (var d = 0; d < app.documents.length; d++) { try { if (app.documents[d].fullName.fsName == reps[s].file.fsName) doc = app.documents[d]; } catch (e) {} }
            try {
                if (!doc) { doc = app.open(reps[s].file); opened = true; }
                app.activeDocument = doc;
                $.global.OSMU_AUTO = { mode: st.mode, file: st.file, msgs: [], outs: 0, errs: [] };
                $.evalFile(main);
                var A = $.global.OSMU_AUTO || { msgs: [], outs: 0, errs: [] };
                step.n = A.outs || 0; step.errs = A.errs ? A.errs.length : 0;
                for (var e1 = 0; e1 < A.errs.length; e1++) step.msgs.push(A.errs[e1]);
                for (var e2 = 0; e2 < A.msgs.length; e2++) step.msgs.push(A.msgs[e2]);
                step.state = step.n ? 'done' : 'error';
                if (!step.n) bad++;
            } catch (e) {
                step.state = 'error'; step.msgs.push('실행 중 오류: ' + e + (e.line ? ' (line ' + e.line + ')' : '')); bad++;
            }
            if (opened && doc) { try { doc.close(SaveOptions.DONOTSAVECHANGES); } catch (e) {} }
            var rtx = '';
            try { repFile = new File(repFile.fsName); if (repFile.exists && repFile.modified.getTime() >= t0 - 2000) rtx = readText(repFile); } catch (e) { rtx = ''; }
            merged.push('=== ' + reps[s].key + ' 대표 (' + step.psd + ') ===\n' + (rtx || '이 대표의 리포트를 못 읽었어요.'));
            writeSt();
        }
        try {
            var mf = new File(repFile.fsName); mf.encoding = 'UTF-8'; mf.open('w');
            mf.write((st.mode == 1 ? '1단계 미리보기' : '2단계 최종') + ' 리포트 · 대표 ' + reps.length + '개 모음 · ' + now() + '\n\n' + merged.join('\n\n') + '\n');
            mf.close();
        } catch (e) { st.msgs.push('리포트 모음을 못 썼어요: ' + e); }
        finish(bad ? 'error' : 'done');
    } catch (e) {
        st.msgs.push('예상 못 한 오류: ' + e + (e.line ? ' (line ' + e.line + ')' : ''));
        finish('error');
    }
})();
