const h = location.hash.slice(1); document.getElementById('buka').href = 'sudeska://gabung?' + (/^u=/.test(h) ? h : 's=' + h);
