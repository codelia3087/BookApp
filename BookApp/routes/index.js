var express = require('express');
var router = express.Router();
var mysql = require('mysql');
var fs = require('fs');
var path = require('path');
var multipart = require('connect-multiparty');
var dotenv = require('dotenv');

// .env 파일 읽기
dotenv.config();

// MySQL 연결 설정
var client = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USERID,
    password: process.env.DB_PASSWD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT
});

// 사진 파일 업로드 폴더 설정 (public/images)
var multipartMiddleware = multipart({
    uploadDir: path.join(__dirname, '../public/images')
});

//도서 목록 조회
router.get('/', function (req, res) {
    var sql = "SELECT book_id, title, author, publisher, DATE_FORMAT(pub_date, '%Y-%m-%d') AS pub_date, tot_page, isbn, price, image FROM book";
    client.query(sql, function (err, results) {
        if (err) {
            console.log('목록 조회 오류');
            console.log(err);
        } else {
            res.render('book_list', { data: results });
        }
    });
});

// 도서 추가 페이지
router.get('/insert', function (req, res) {
    res.render('book_insert');
});

// 도서 추가 처리
router.post('/insert', multipartMiddleware, function (req, res) {
    var body = req.body;
    var imgFile = req.files.image;
    var imageName = '';

    // 사진 파일이 있으면 public/images 폴더로 이름 바꿔서 저장
    if (imgFile && imgFile.size > 0) {
        imageName = imgFile.name;
        var outputPath = path.join(__dirname, '../public/images', imageName);
        fs.rename(imgFile.path, outputPath, function (err) {
            if (err) {
                console.log('파일 저장 오류');
            }
        });
    }

    var sql = 'INSERT INTO book (title, author, publisher, pub_date, tot_page, isbn, price, image) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
    client.query(sql, [
        body.title, body.author, body.publisher, body.pub_date,
        body.tot_page, body.isbn, body.price, imageName
    ], function (err) {
        if (err) {
            console.log('도서 추가 오류');
            console.log(err);
        } else {
            res.redirect('/');
        }
    });
});

// 도서 수정 페이지
router.get('/edit/:id', function (req, res) {
    var sql = "SELECT book_id, title, author, publisher, DATE_FORMAT(pub_date, '%Y-%m-%d') AS pub_date, tot_page, isbn, price, image FROM book WHERE book_id = ?";
    client.query(sql, [req.params.id], function (err, results) {
        if (err) {
            console.log('수정 페이지 조회 오류');
            console.log(err);
        } else {
            res.render('book_edit', { data: results[0] });
        }
    });
});

// 도서 수정 처리
router.post('/edit/:id', multipartMiddleware, function (req, res) {
    var body = req.body;
    var imgFile = req.files.image;
    var imageName = body.old_image;

    // 새 사진 파일 있으면 바꾸기
    if (imgFile && imgFile.size > 0) {
        imageName = imgFile.name;
        var outputPath = path.join(__dirname, '../public/images', imageName);
        fs.rename(imgFile.path, outputPath, function (err) {
            if (err) {
                console.log('파일 수정 저장 오류');
            }
        });
    }

    var sql = 'UPDATE book SET title=?, author=?, publisher=?, pub_date=?, tot_page=?, isbn=?, price=?, image=? WHERE book_id=?';
    client.query(sql, [
        body.title, body.author, body.publisher, body.pub_date,
        body.tot_page, body.isbn, body.price, imageName, req.params.id
    ], function (err) {
        if (err) {
            console.log('도서 수정 오류');
            console.log(err);
        } else {
            res.redirect('/');
        }
    });
});

// 도서 삭제(외래키 때문에 리뷰 먼저 삭제)
router.get('/delete/:id', function (req, res) {
    client.query('DELETE FROM book_review WHERE book_id = ?', [req.params.id], function (err) {
        if (err) {
            console.log('리뷰 삭제 오류');
            console.log(err);
        } else {
            client.query('DELETE FROM book WHERE book_id = ?', [req.params.id], function (err) {
                if (err) {
                    console.log('도서 삭제 오류');
                    console.log(err);
                } else {
                    res.redirect('/');
                }
            });
        }
    });
});

// 도서 정보 및 리뷰 조회
router.get('/review/:id', function (req, res) {
    var bookSql = "SELECT book_id, title, author, publisher, DATE_FORMAT(pub_date, '%Y-%m-%d') AS pub_date, tot_page, isbn, price, image FROM book WHERE book_id = ?";
    client.query(bookSql, [req.params.id], function (err, bookResults) {
        if (err) {
            console.log('도서 상세 조회 오류');
            console.log(err);
        } else {
            client.query('SELECT * FROM book_review WHERE book_id = ?', [req.params.id], function (err, reviewResults) {
                if (err) {
                    console.log('리뷰 목록 조회 오류');
                    console.log(err);
                } else {
                    res.render('book_review', {
                        book: bookResults[0],
                        reviews: reviewResults
                    });
                }
            });
        }
    });
});

// 리뷰 등록
router.post('/review/:id', function (req, res) {
    var body = req.body;
    client.query('INSERT INTO book_review (writer, content, book_id) VALUES (?, ?, ?)', [
        body.writer, body.content, req.params.id
    ], function (err) {
        if (err) {
            console.log('리뷰 추가 오류');
            console.log(err);
        } else {
            res.redirect('/review/' + req.params.id);
        }
    });
});

// 개별 리뷰 삭제 (추가 기능)
router.get('/review/delete/:review_no/:book_id', function (req, res) {
    client.query('DELETE FROM book_review WHERE review_no = ?', [req.params.review_no], function (err) {
        if (err) {
            console.log('개별 리뷰 삭제 오류');
            console.log(err);
        } else {
            res.redirect('/review/' + req.params.book_id);
        }
    });
});

module.exports = router;
