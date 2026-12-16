// osmu_hello.jsx : 도우미 시험용. 바깥(배치 파일)에서 포토샵 스크립트가 실행되는지만 확인해요. PSD는 건드리지 않아요.
#target photoshop
(function () {
    var here = File($.fileName).parent;
    var f = new File(here + '/osmu_hello_result.txt');
    f.encoding = 'UTF-8'; f.open('w');
    f.writeln('OK ' + new Date().toLocaleString());
    f.writeln('Photoshop ' + app.version);
    f.writeln('script ' + decodeURI(File($.fileName).fsName));
    f.close();
    alert('도우미 시험 성공!\n\n바깥에서 포토샵 스크립트를 실행할 수 있어요.\n결과 파일: ' + decodeURI(f.fsName));
})();
