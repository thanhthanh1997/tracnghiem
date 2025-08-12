/**
 * =================================================================
 * app.js - Tệp JavaScript chính cho toàn bộ website (ĐÃ SỬA LỖI)
 * Phiên bản này đã loại bỏ hoàn toàn việc sử dụng `sessionId`
 * và chuyển sang cơ chế xác thực bằng session cookie chuẩn của PHP.
 * =================================================================
 */

// -----------------------------------------------------------------
// PHẦN 1: CẤU HÌNH VÀ CÁC HÀM TIỆN ÍCH
// -----------------------------------------------------------------

/**
 * @description Đây là URL gốc trỏ đến file API chính của bạn ở phía back-end.
 * Mọi yêu cầu từ front-end (JavaScript) sẽ được gửi đến địa chỉ này.
 */
const GOOGLE_SHEET_API_BASE_URL = '/api/index.php';

/**
 * @description Kiểm tra xem người dùng đã đăng nhập hay chưa.
 * @returns {boolean} - Trả về `true` nếu có 'userId' trong localStorage, ngược lại trả về `false`.
 *
 * [SỬA LỖI]: Đã xóa bỏ việc kiểm tra `sessionId`. Việc xác thực giờ đây
 * hoàn toàn dựa vào session cookie mà trình duyệt tự động quản lý.
 * Chúng ta chỉ cần biết có `userId` để nhận diện người dùng ở phía client.
 */
function isAuthenticated() {
    return localStorage.getItem('userId');
}

/**
 * @description Xử lý việc đăng xuất người dùng.
 *
 * [SỬA LỖI]: Đã xóa bỏ việc xóa `sessionId` khỏi localStorage vì nó không còn được sử dụng.
 */
function logout() {
    localStorage.removeItem('userId');
    localStorage.removeItem('role'); // <-- Thêm dòng này
    localStorage.removeItem('displayName'); // <-- Thêm dòng này
    window.location.href = '/login.html';
}

/**
 * @description Gửi kết quả bài trắc nghiệm lên server để lưu lại.
 * @param {string} subject - Slug của môn học (ví dụ: 'z_Match').
 * @param {number} score - Số câu trả lời đúng.
 * @param {number} totalQuestions - Tổng số câu hỏi.
 * @param {Array} detailedAnswers - Mảng chi tiết các câu trả lời của người dùng.
 *
/**
 * @description Gửi kết quả bài trắc nghiệm lên server và TRẢ VỀ kết quả.
 * @returns {Promise<Object>} - Trả về một object chứa { success: boolean, message: string }.
 */
async function saveQuizResult(subject, score, totalQuestions, detailedAnswers = []) {
    if (!isAuthenticated()) {
        console.log("Người dùng chưa đăng nhập, bỏ qua việc lưu kết quả.");
        // Trả về một kết quả không thành công để giao diện có thể xử lý
        return { success: false, message: 'Người dùng chưa đăng nhập.' };
    }

    console.log(`Đang chuẩn bị lưu kết quả: Môn ${subject} - ${score}/${totalQuestions}`);

    try {
        const response = await fetch(GOOGLE_SHEET_API_BASE_URL, {
            method: 'POST',
            credentials: 'include',
            body: new URLSearchParams({
                action: 'saveQuizResult',
                subject: subject,
                score: score,
                totalQuestions: totalQuestions,
                answers: JSON.stringify(detailedAnswers)
            })
        });

        const result = await response.json();

        if (response.ok) {
            console.log("Phản hồi từ server (saveQuizResult):", result.message);
            return result; // Trả về kết quả thành công { success: true, ... }
        } else {
            // Nếu server trả về lỗi (như 401), ném lỗi với thông điệp từ server
            throw new Error(result.message || 'Lỗi không xác định từ server.');
        }
    } catch (error) {
        console.error("Lỗi khi đang lưu kết quả:", error);
        // Trả về một object lỗi để giao diện có thể xử lý
        return { success: false, message: error.message };
    }
}

// -----------------------------------------------------------------
// PHẦN 2: TẢI DỮ LIỆU
// -----------------------------------------------------------------

/**
 * @description Lấy dữ liệu câu hỏi từ server cho một môn học và lớp cụ thể.
 * @param {string} subjectSlug - Slug của môn học.
 * @param {string} className - Tên lớp (ví dụ: '10', '11', '12', 'all').
 * @returns {Promise<Object|null>} - Trả về đối tượng dữ liệu nếu thành công, ngược lại là null.
 */
async function fetchSheetData(subjectSlug, className = '') {
    try {
        const apiUrl = `${GOOGLE_SHEET_API_BASE_URL}?action=getSheetData&subject=${subjectSlug}&class=${className}`;
        const response = await fetch(apiUrl);
        if (!response.ok) {
            throw new Error(`Lỗi HTTP! Trạng thái: ${response.status}`);
        }
        const result = await response.json();
        if (result.success) {
            return result.data;
        } else {
            throw new Error(result.message || 'Không thể tải dữ liệu từ API');
        }
    } catch (error) {
        console.error(`Lỗi khi tải dữ liệu cho môn: ${subjectSlug}`, error);
        return null; // Trả về null nếu có lỗi
    }
}


// -----------------------------------------------------------------
// PHẦN 3: TẠO GIAO DIỆN CHUNG (HEADER & FOOTER)
// -----------------------------------------------------------------

/**
 * @description Tạo và thêm Header vào trang.
 * Menu sẽ thay đổi tùy theo người dùng đã đăng nhập hay chưa.
 */
function loadHeader() {
    const isLoggedIn = isAuthenticated();
    // Lấy vai trò từ localStorage, nếu không có thì mặc định là 'user'
    const userRole = localStorage.getItem('role') || 'user'; 

    let desktopAccountMenu = '';
    let mobileAccountMenu = '';
    // --- PHẦN THÊM MỚI ---
    let adminMenuDesktop = '';
    let adminMenuMobile = '';

    // Nếu người dùng là 'admin', tạo menu quản lý
    if (userRole === 'admin') {
        adminMenuDesktop = `
            <li><a href="/admin" class="text-red-500 hover:text-red-700 font-bold">Quản lý Website</a></li>
        `;
        adminMenuMobile = `
            <li><a href="/admin" class="block text-red-500 font-bold text-lg">Quản lý Website</a></li>
        `;
    }
    // --- KẾT THÚC PHẦN THÊM MỚI ---

    if (isLoggedIn) {
        desktopAccountMenu = `
            <li><a href="/profile.html" class="block px-4 py-2 text-gray-700 hover:bg-gray-100">Hồ sơ</a></li>
            <li><a href="#" class="logout-trigger block px-4 py-2 text-gray-700 hover:bg-gray-100">Đăng xuất</a></li>
        `;
        mobileAccountMenu = `
            <li><a href="/profile.html" class="block text-gray-600 hover:text-blue-600 text-base">Hồ sơ</a></li>
            <li><a href="#" class="logout-trigger block text-gray-600 hover:text-blue-600 text-base">Đăng xuất</a></li>
        `;
    } else {
        // ... (giữ nguyên phần này)
        desktopAccountMenu = `
            <li><a href="/login.html" class="block px-4 py-2 text-gray-700 hover:bg-gray-100">Đăng nhập</a></li>
            <li><a href="/register.html" class="block px-4 py-2 text-gray-700 hover:bg-gray-100">Đăng ký</a></li>
        `;
        mobileAccountMenu = `
            <li><a href="/login.html" class="block text-gray-600 hover:text-blue-600 text-base">Đăng nhập</a></li>
            <li><a href="/register.html" class="block text-gray-600 hover:text-blue-600 text-base">Đăng ký</a></li>
        `;
    }

    const headerHtml = `
        <header class="bg-white shadow-md py-4 px-6 fixed w-full z-30 rounded-b-lg">
            <div class="container mx-auto flex justify-between items-center">
                <a href="/" class="flex items-center space-x-2">
                    <img src="https://placehold.co/40x40/007bff/ffffff?text=LOGO" alt="Logo Website" class="rounded-full">
                    <span class="text-2xl font-bold text-gray-800">Kho Trắc Nghiệm</span>
                </a>
                <nav class="hidden md:flex space-x-6">
                    <ul class="flex items-center space-x-6">
                        <li><a href="/" class="text-gray-600 hover:text-blue-600 font-medium">Trang chủ</a></li>
                        <li><a href="/#latest-posts-section" class="text-gray-600 hover:text-blue-600 font-medium">Blog</a></li>
                        <li class="relative group">
                            <a href="#" onclick="return false;" class="text-gray-600 hover:text-blue-600 font-medium flex items-center">
                                Trắc nghiệm <span class="ml-1 text-xs">▼</span>
                            </a>
                            <ul class="absolute hidden group-hover:block bg-white shadow-lg rounded-md pt-2 w-40 py-2">
                                <li><a href="/quiz.html" class="block px-4 py-2 text-gray-700 hover:bg-gray-100">Ôn tập</a></li>
                                <li><a href="#" class="block px-4 py-2 text-gray-700 hover:bg-gray-100">Thi thử</a></li>
                            </ul>
                        </li>
                        <li><a href="/leaderboard.html" class="text-gray-600 hover:text-blue-600 font-medium">Bảng xếp hạng</a></li>
                        ${adminMenuDesktop} <li class="relative group">
                            <a href="#" class="text-gray-600 hover:text-blue-600 font-medium flex items-center">
                                Tài khoản <span class="ml-1 text-xs">▼</span>
                            </a>
                            <ul class="absolute hidden group-hover:block bg-white shadow-lg rounded-md pt-2 w-40 py-2">
                                ${desktopAccountMenu}
                            </ul>
                        </li>
                    </ul>
                </nav>
                <div class="md:hidden">
                    <button id="mobile-menu-button" class="text-gray-600"><svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16m-4 6h4"></path></svg></button>
                </div>
            </div>
        </header>
        <div id="mobile-menu-overlay" class="mobile-menu-overlay"></div>
        <div id="mobile-menu" class="mobile-menu">
            <button id="close-mobile-menu" class="absolute top-4 right-4 text-gray-600"><svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
            <ul class="space-y-4 mt-12">
                <li><a href="/" class="block text-gray-800 font-medium text-lg">Trang chủ</a></li>
                <li><a href="/#latest-posts-section" class="text-gray-600 hover:text-blue-600 font-medium">Blog</a></li>
                <li>
                    <a href="#" id="mobile-quiz-trigger" class="flex justify-between items-center text-gray-800 font-medium text-lg">
                        <span>Trắc nghiệm</span>
                        <svg id="mobile-quiz-arrow" class="w-4 h-4 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                    </a>
                    <ul id="mobile-quiz-submenu" class="hidden pl-4 mt-2 space-y-2">
                        <li><a href="/quiz.html" class="block text-gray-600 hover:text-blue-600 text-base">Ôn tập</a></li>
                        <li><a href="#" class="block text-gray-600 hover:text-blue-600 text-base">Thi thử</a></li>
                    </ul>
                </li>
                <li><a href="/leaderboard.html" class="block text-gray-800 font-medium text-lg">Bảng xếp hạng</a></li>
                ${adminMenuMobile} <li>
                    <a href="#" id="mobile-account-trigger" class="flex justify-between items-center text-gray-800 font-medium text-lg">
                        <span>Tài khoản</span>
                        <svg id="mobile-account-arrow" class="w-4 h-4 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                    </a>
                    <ul id="mobile-submenu" class="hidden pl-4 mt-2 space-y-2">
                        ${mobileAccountMenu}
                    </ul>
                </li>
            </ul>
        </div>
    `;
    document.body.insertAdjacentHTML('afterbegin', headerHtml);
}

/**
 * @description Tạo và thêm Footer vào trang.
 */
function loadFooter() {
    const footerHtml = `
        <footer class="bg-gray-800 text-white py-8 mt-auto">
            <div class="container mx-auto px-4">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
                    <div>
                        <h3 class="text-xl font-bold mb-3">Về chúng tôi</h3>
                        <p class="text-gray-400">Website Kho Trắc Nghiệm là nơi để bạn ôn luyện kiến thức và thi thử các môn học.</p>
                    </div>
                    <div>
                        <h3 class="text-xl font-bold mb-3">Liên kết nhanh</h3>
                        <ul class="space-y-2">
                            <li><a href="/" class="hover:text-blue-400">Trang chủ</a></li>
                            <li><a href="/quiz.html" class="hover:text-blue-400">Trắc nghiệm</a></li>
                            <li><a href="/leaderboard.html" class="hover:text-blue-400">Bảng xếp hạng</a></li>
                        </ul>
                    </div>
                    <div>
                        <h3 class="text-xl font-bold mb-3">Liên hệ</h3>
                        <p class="text-gray-400">Email: support@quizmaster.com</p>
                        <p class="text-gray-400">Điện thoại: +84 123 456 789</p>
                    </div>
                </div>
                <div class="border-t border-gray-700 mt-8 pt-6 text-center">
                    <p class="text-gray-500">&copy; 2025 Kho Trắc Nghiệm. All Rights Reserved.</p>
                </div>
            </div>
        </footer>
    `;
    document.body.insertAdjacentHTML('beforeend', footerHtml);
}

// -----------------------------------------------------------------
// PHẦN 4: THIẾT LẬP CÁC SỰ KIỆN
// -----------------------------------------------------------------

/**
 * @description Gắn sự kiện cho các nút đăng xuất trên toàn trang.
 * Sử dụng event delegation để chỉ cần một listener duy nhất trên body.
 */
function setupLogout() {
    document.body.addEventListener('click', function(e) {
        // Nếu phần tử được click có class 'logout-trigger'
        if (e.target.classList.contains('logout-trigger')) {
            e.preventDefault(); // Ngăn hành vi mặc định của thẻ <a>
            if (confirm('Bạn có chắc chắn muốn đăng xuất?')) {
                logout();
            }
        }
    });
}

/**
 * @description Thiết lập chức năng cho menu trên thiết bị di động (mobile).
 */
function setupMobileMenu() {
    const mobileMenuBtn = document.getElementById('mobile-menu-button');
    const mobileMenu = document.getElementById('mobile-menu');
    const mobileMenuOverlay = document.getElementById('mobile-menu-overlay');
    const closeMobileMenuBtn = document.getElementById('close-mobile-menu');

    if (mobileMenuBtn && mobileMenu && mobileMenuOverlay && closeMobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', () => {
            mobileMenu.classList.add('open');
            mobileMenuOverlay.style.display = 'block';
        });

        const closeMenu = () => {
            mobileMenu.classList.remove('open');
            mobileMenuOverlay.style.display = 'none';
        };

        closeMobileMenuBtn.addEventListener('click', closeMenu);
        mobileMenuOverlay.addEventListener('click', closeMenu);
    }

    // Logic cho menu con "Tài khoản"
    const accountTrigger = document.getElementById('mobile-account-trigger');
    const subMenu = document.getElementById('mobile-submenu');
    const arrow = document.getElementById('mobile-account-arrow');

    if (accountTrigger && subMenu && arrow) {
        accountTrigger.addEventListener('click', (e) => {
            e.preventDefault();
            subMenu.classList.toggle('hidden');
            arrow.classList.toggle('rotate-180');
        });
    }

    // Logic cho menu con "Trắc nghiệm"
    const quizTrigger = document.getElementById('mobile-quiz-trigger');
    const quizSubMenu = document.getElementById('mobile-quiz-submenu');
    const quizArrow = document.getElementById('mobile-quiz-arrow');

    if (quizTrigger && quizSubMenu && quizArrow) {
        quizTrigger.addEventListener('click', (e) => {
            e.preventDefault();
            quizSubMenu.classList.toggle('hidden');
            quizArrow.classList.toggle('rotate-180');
        });
    }
}

// -----------------------------------------------------------------
// PHẦN 5: ĐIỂM KHỞI ĐỘNG CỦA ỨNG DỤNG
// -----------------------------------------------------------------

/**
 * @description Lắng nghe sự kiện DOMContentLoaded.
 * Sự kiện này được kích hoạt khi cây DOM đã được trình duyệt xây dựng xong,
 * đảm bảo rằng tất cả các phần tử HTML đã có mặt trước khi JavaScript tương tác với chúng.
 */
document.addEventListener('DOMContentLoaded', () => {
    // 1. Tải các thành phần giao diện chung.
    loadHeader();
    loadFooter();

    // 2. Gắn các sự kiện cho những thành phần vừa tải.
    setupMobileMenu();
    setupLogout();

    console.log('Các thành phần chung (Header, Footer, Menus) đã được tải thành công.');
});
