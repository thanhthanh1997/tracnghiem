<?php
// File: /sitemap.php
header("Content-Type: application/xml; charset=utf-8");

require 'api/db_connect.php'; // Đảm bảo đường dẫn này đúng

$baseUrl = "https://" . $_SERVER['HTTP_HOST']; // Tự động lấy tên miền

echo '<?xml version="1.0" encoding="UTF-8"?>';
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';

// Lấy các trang tĩnh
echo "<url><loc>$baseUrl/</loc></url>";
echo "<url><loc>$baseUrl/blog</loc></url>";
echo "<url><loc>$baseUrl/quiz</loc></url>";

// Lấy các bài viết động từ CSDL
$result = $conn->query("SELECT post_name, post_date FROM post WHERE post_status = 'published'");
while($row = $result->fetch_assoc()) {
    echo '<url>';
    // URL đã được làm sạch bằng .htaccess nên không cần .html
    echo '<loc>' . $baseUrl . '/single-post/' . $row['post_name'] . '</loc>'; 
    echo '<lastmod>' . date('c', strtotime($row['post_date'])) . '</lastmod>';
    echo '</url>';
}

$conn->close();
echo '</urlset>';