// Demo VNOJ Problem (with real executable test plan + Python generator) & Demo Batch Grading Session

export function createDemoProblem() {
  return {
    id: 'demo_prob_tramsac',
    code: 'TRAMSAC',
    title: 'Chia chặng trạm sạc xe điện',
    level: 'HSG Cấp Tỉnh / Thành phố',
    topics: ['Tìm kiếm nhị phân', 'Tham lam'],
    timeLimit: '1.0 giây',
    memoryLimit: '256 MB',
    maxScore: 20,
    statement:
      'Trên một tuyến đường cao tốc dài gồm $N$ đoạn đường liên tiếp được đánh số từ $1$ đến $N$. Để đi hết đoạn đường thứ $i$, một chiếc xe điện cần tiêu thụ chính xác $a_i$ đơn vị năng lượng.\n\n' +
      'Ban quản lý dự kiến chia toàn bộ $N$ đoạn đường này thành **không quá $K$ chặng liên tiếp** (mỗi chặng gồm ít nhất một đoạn đường và có một trạm sạc đặt tại điểm kết thúc chặng). Khi đi qua mỗi chặng, xe phải đủ pin để vượt qua tất cả các đoạn đường trong chặng đó mà không cần sạc giữa chừng.\n\n' +
      '**Yêu cầu:** Hãy tìm dung lượng pin tối thiểu $C$ cần thiết của chiếc xe điện sao cho tồn tại cách chia $N$ đoạn đường thành không quá $K$ chặng liên tiếp mà tổng năng lượng tiêu thụ của mỗi chặng không vượt quá $C$.',
    inputFormat:
      '- Dòng đầu tiên chứa hai số nguyên dương $N$ và $K$ ($1 \\le K \\le N \\le 2 \\cdot 10^5$).\n' +
      '- Dòng thứ hai chứa $N$ số nguyên dương $a_1, a_2, \\dots, a_N$ ($1 \\le a_i \\le 10^9$).',
    outputFormat:
      'In ra một số nguyên duy nhất là dung lượng pin tối thiểu $C$ tìm được.',
    constraints:
      '- $1 \\le K \\le N \\le 2 \\cdot 10^5$\n' +
      '- $1 \\le a_i \\le 10^9$ với mọi $1 \\le i \\le N$.\n' +
      '- Lưu ý: Tổng $\\sum a_i$ có thể lên tới $2 \\cdot 10^{14}$, vượt giới hạn kiểu số nguyên 32-bit (`int`).',
    subtasks: [
      { name: 'Subtask 1', score: 6, constraint: '$N \\le 20$, $a_i \\le 10^3$' },
      { name: 'Subtask 2', score: 6, constraint: '$N \\le 1000$, $K \\le 100$, $a_i \\le 10^6$' },
      { name: 'Subtask 3', score: 8, constraint: 'Không có ràng buộc bổ sung ($N \\le 2 \\cdot 10^5, a_i \\le 10^9$)' }
    ],
    samples: [
      {
        input: '5 3\n7 2 5 10 8',
        output: '14',
        explanation:
          'Chia thành 3 chặng: $[7, 2, 5]$ (tổng $14$), $[10]$ (tổng $10$), $[8]$ (tổng $8$). Dung lượng pin lớn nhất là $\\max(14, 10, 8) = 14$.'
      },
      {
        input: '5 2\n7 2 5 10 8',
        output: '18',
        explanation:
          'Chia thành 2 chặng: $[7, 2, 5]$ (tổng $14$) và $[10, 8]$ (tổng $18$). Kết quả tối ưu là $18$.'
      }
    ],
    solutionIdea:
      '- **Subtask 1 ($N \\le 20$):** Duyệt quay lui hoặc bitmask chọn điểm ngắt.\n' +
      '- **Subtask 2 ($N \\le 1000, K \\le 100$):** Quy hoạch động $dp[i][j] = \\min_{t < i} \\max(dp[t][j-1], S_i - S_t)$, độ phức tạp $O(N^2 K)$.\n' +
      '- **Subtask 3 (Tối ưu):** Chặt nhị phân theo đáp án $C \\in [\\max a_i, \\sum a_i]$. Kiểm tra mỗi giá trị $mid$ bằng tham lam trong $O(N)$. Tổng độ phức tạp $O(N \\log(\\sum a_i))$.',
    timeComplexity: '$O(N \\log(\\sum a_i))$',
    spaceComplexity: '$O(N)$',
    solutionCodeCpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int n, k;
    if (!(cin >> n >> k)) return 0;
    vector<long long> a(n);
    long long lo = 0, hi = 0;
    for (int i = 0; i < n; ++i) {
        cin >> a[i];
        lo = max(lo, a[i]);
        hi += a[i];
    }

    auto ok = [&](long long cap) -> bool {
        int seg = 1;
        long long cur = 0;
        for (int i = 0; i < n; ++i) {
            if (cur + a[i] <= cap) {
                cur += a[i];
            } else {
                seg++;
                cur = a[i];
            }
        }
        return seg <= k;
    };

    long long ans = hi;
    while (lo <= hi) {
        long long mid = lo + (hi - lo) / 2;
        if (ok(mid)) {
            ans = mid;
            hi = mid - 1;
        } else {
            lo = mid + 1;
        }
    }
    cout << ans << '\\n';
    return 0;
}`,
    solutionCodePy: `import sys

data = list(map(int, sys.stdin.read().split()))
if data:
    n, k = data[0], data[1]
    a = data[2:2 + n]
    lo, hi = max(a), sum(a)

    def ok(cap):
        seg = 1
        cur = 0
        for x in a:
            if cur + x <= cap:
                cur += x
            else:
                seg += 1
                cur = x
        return seg <= k

    while lo < hi:
        mid = (lo + hi) // 2
        if ok(mid):
            hi = mid
        else:
            lo = mid + 1
    print(lo)`,
    testPlanNotes: 'Bộ test gồm 14 test phân bổ đều theo 3 Subtask: kiểm tra ví dụ mẫu, biên nhỏ (N=1, K=1, K=N), ngẫu nhiên tăng dần độ khó, bẫy chống chia đều trung bình và test giới hạn tối đa kiểm tra tràn kiểu int.',
    testPlan: [
      { group: 'Subtask 1', points: 6, type: 'sample', count: 2, params: 'Lấy từ 2 ví dụ mẫu đề bài', description: 'Kiểm tra hiểu đề và định dạng I/O' },
      { group: 'Subtask 1', points: 6, type: 'edge_min', count: 2, params: 'N=1..5, K=1 hoặc K=N, a_i<=100', description: 'Biên nhỏ nhất (N=1, K=1, K=N)' },
      { group: 'Subtask 1', points: 6, type: 'random', count: 2, params: 'N=15..20, a_i<=1000', description: 'Ngẫu nhiên giới hạn Subtask 1' },
      { group: 'Subtask 2', points: 6, type: 'anti_greedy', count: 2, params: 'N=500, K=25, có 1 phần tử cực lớn 10^6', description: 'Chống công thức chia trung bình đơn giản' },
      { group: 'Subtask 2', points: 6, type: 'random', count: 2, params: 'N=800..1000, K=50..100, a_i<=10^6', description: 'Ngẫu nhiên tối đa Subtask 2' },
      { group: 'Subtask 3', points: 8, type: 'edge_special', count: 2, params: 'N=100000, K=1 và K=N, a_i=10^9', description: 'Bẫy tràn số 32-bit int (tổng ~ 10^14)' },
      { group: 'Subtask 3', points: 8, type: 'max_constraint', count: 2, params: 'N=200000, K=random, a_i<=10^9', description: 'Giới hạn tối đa kiểm tra thời gian O(N log S)' }
    ],
    generatorScript: `# Script Python sinh Input chuẩn cho bài TRAMSAC
# Định nghĩa hàm generate_input(case_type, params, index_in_row, rng) -> str

def generate_input(case_type: str, params: str, index_in_row: int, rng) -> str:
    p = (params or "").lower()

    if case_type == "edge_min":
        if index_in_row == 0:
            return "1 1\\n42\\n"
        n = 5
        k = n if index_in_row % 2 == 1 else 1
        a = [rng.randint(1, 100) for _ in range(n)]
        return f"{n} {k}\\n" + " ".join(map(str, a)) + "\\n"

    if case_type == "anti_greedy":
        n = 500
        k = 25
        a = [rng.randint(1, 50) for _ in range(n)]
        a[rng.randint(0, n - 1)] = 10**6
        if index_in_row % 2 == 1:
            a[0] = 999999
            a[-1] = 888888
        return f"{n} {k}\\n" + " ".join(map(str, a)) + "\\n"

    if case_type == "edge_special":
        n = 5000
        k = 1 if index_in_row % 2 == 0 else n
        a = [10**9] * n
        return f"{n} {k}\\n" + " ".join(map(str, a)) + "\\n"

    if case_type == "max_constraint":
        n = 10000
        k = rng.randint(10, 500) if index_in_row == 0 else rng.randint(2, 5)
        a = [rng.randint(1, 10**9) for _ in range(n)]
        return f"{n} {k}\\n" + " ".join(map(str, a)) + "\\n"

    # Random cases parsed by constraint hint
    if "1000" in p and "10^6" in p:
        n = rng.randint(800, 1000)
        k = rng.randint(20, 100)
        a = [rng.randint(1, 10**6) for _ in range(n)]
    elif "200000" in p or "10^9" in p:
        n = rng.randint(50000, 150000)
        k = rng.randint(5, n // 2)
        a = [rng.randint(1, 10**9) for _ in range(n)]
    else:
        n = rng.randint(12, 20)
        k = rng.randint(2, n - 1)
        a = [rng.randint(1, 1000) for _ in range(n)]

    return f"{n} {k}\\n" + " ".join(map(str, a)) + "\\n"
`
  };
}

export function createDemoSession() {
  const p = createDemoProblem();
  const problemText =
    `Bài ${p.code} — ${p.title}\n${p.statement}\n\nInput:\n${p.inputFormat}\n\nOutput:\n${p.outputFormat}\n\nSubtasks:\n` +
    p.subtasks.map((s) => `- ${s.name} (${s.score}đ): ${s.constraint}`).join('\n');

  const submissions = [
    {
      id: 'sub_demo_1',
      studentName: 'Nguyễn Minh Khôi',
      fileName: 'TRAMSAC.cpp',
      problemKey: 'TRAMSAC',
      language: 'C++',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    freopen("TRAMSAC.INP", "r", stdin);
    freopen("TRAMSAC.OUT", "w", stdout);

    int n, k;
    cin >> n >> k;
    vector<long long> a(n);
    long long l = 0, r = 0;
    for (int i = 0; i < n; i++) {
        cin >> a[i];
        l = max(l, a[i]);
        r += a[i];
    }

    auto check = [&](long long lim) {
        int cnt = 1;
        long long s = 0;
        for (long long x : a) {
            if (s + x <= lim) s += x;
            else { cnt++; s = x; }
        }
        return cnt <= k;
    };

    while (l < r) {
        long long mid = l + (r - l) / 2;
        if (check(mid)) r = mid;
        else l = mid + 1;
    }
    cout << l << "\\n";
    return 0;
}`,
      status: 'done',
      analysis: {
        score: 20,
        level: 'Tối ưu',
        approach: 'Chặt nhị phân kết quả kết hợp kiểm tra tham lam tuyến tính.',
        estimatedSubtasks: 'Qua toàn bộ Subtask 1, 2, 3 (100% test).',
        timeComplexity: 'O(N log(sum(a)))',
        spaceComplexity: 'O(N)',
        errors: [],
        codeQuality: 'Code rất sạch, dùng long long hợp lý, tối ưu tốc độ nhập xuất chuẩn thi HSG.',
        studentFeedback:
          'Bài làm xuất sắc! Em cài đặt chặt nhị phân kết quả gọn gàng, xử lý chuẩn kiểu dữ liệu 64-bit và định dạng tệp TRAMSAC.INP/OUT. Phát huy phong độ này nhé!',
        teacherNotes: 'Có thể lấy bài của Khôi làm bài mẫu chữa trên lớp.'
      }
    },
    {
      id: 'sub_demo_2',
      studentName: 'Trần Gia Bảo',
      fileName: 'TRAMSAC.cpp',
      problemKey: 'TRAMSAC',
      language: 'C++',
      code: `#include <bits/stdc++.h>
using namespace std;

int n, k, a[200005];

bool check(int lim) {
    int cnt = 1, s = 0;
    for (int i = 1; i <= n; i++) {
        if (s + a[i] <= lim) s += a[i];
        else { cnt++; s = a[i]; }
    }
    return cnt <= k;
}

int main() {
    freopen("TRAMSAC.INP", "r", stdin);
    freopen("TRAMSAC.OUT", "w", stdout);
    cin >> n >> k;
    int l = 0, r = 0;
    for (int i = 1; i <= n; i++) {
        cin >> a[i];
        l = max(l, a[i]);
        r += a[i];
    }
    int ans = r;
    while (l <= r) {
        int mid = (l + r) / 2;
        if (check(mid)) { ans = mid; r = mid - 1; }
        else l = mid + 1;
    }
    cout << ans;
}`,
      status: 'done',
      analysis: {
        score: 12,
        level: 'Khá tốt',
        approach: 'Chặt nhị phân kết quả kết hợp kiểm tra tham lam.',
        estimatedSubtasks: 'Qua Subtask 1 và 2; bị WA ở Subtask 3 do tràn số nguyên 32-bit.',
        timeComplexity: 'O(N log(sum(a)))',
        spaceComplexity: 'O(N)',
        errors: [
          {
            type: 'Tràn số',
            detail: 'Khai báo `r`, `mid`, `s`, `ans` bằng `int` trong khi tổng $\\sum a_i$ lên tới $2\\cdot 10^{14}$, gây tràn số ở Subtask 3.'
          },
          {
            type: 'Phong cách code',
            detail: 'Thiếu `ios::sync_with_stdio(false); cin.tie(nullptr);` khi đọc $2\\cdot 10^5$ số.'
          }
        ],
        codeQuality: 'Ý tưởng hoàn toàn đúng và mạch lạc nhưng cần kiểm tra kỹ giới hạn kiểu dữ liệu.',
        studentFeedback:
          'Em nắm rất vững thuật toán chặt nhị phân kết quả! Tuy nhiên cần đổi các biến tổng và cận `l, r, mid, s, ans` sang `long long` để không bị tràn số ở Subtask 3, và nhớ thêm fast I/O nhé.',
        teacherNotes: 'Lỗi kinh điển khi gặp ràng buộc a_i <= 10^9.'
      }
    },
    {
      id: 'sub_demo_3',
      studentName: 'Lê Hoàng Nam',
      fileName: 'TRAMSAC.cpp',
      problemKey: 'TRAMSAC',
      language: 'C++',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    freopen("TRAMSAC.INP", "r", stdin);
    freopen("TRAMSAC.OUT", "w", stdout);

    int n, k;
    cin >> n >> k;
    vector<long long> arr(n);
    long long left_v = 0, right_v = 0;
    for (int i = 0; i < n; i++) {
        cin >> arr[i];
        left_v = max(left_v, arr[i]);
        right_v += arr[i];
    }

    auto kt = [&](long long max_cap) {
        int dem = 1;
        long long tong = 0;
        for (long long val : arr) {
            if (tong + val <= max_cap) tong += val;
            else { dem++; tong = val; }
        }
        return dem <= k;
    };

    while (left_v < right_v) {
        long long giua = left_v + (right_v - left_v) / 2;
        if (kt(giua)) right_v = giua;
        else left_v = giua + 1;
    }
    cout << left_v << "\\n";
    return 0;
}`,
      status: 'done',
      analysis: {
        score: 20,
        level: 'Tối ưu',
        approach: 'Chặt nhị phân kết quả kết hợp kiểm tra tham lam.',
        estimatedSubtasks: 'Qua toàn bộ 3 subtask.',
        timeComplexity: 'O(N log(sum(a)))',
        spaceComplexity: 'O(N)',
        errors: [],
        codeQuality: 'Cấu trúc mã nguồn trùng khớp rất cao với bài của Nguyễn Minh Khôi.',
        studentFeedback: 'Thuật toán và cài đặt chính xác, xử lý đầy đủ giới hạn 64-bit và định dạng tệp.',
        teacherNotes: 'Cảnh báo: cần trao đổi thêm vì cấu trúc code trùng khớp với Nguyễn Minh Khôi.'
      }
    },
    {
      id: 'sub_demo_4',
      studentName: 'Phạm Quỳnh Anh',
      fileName: 'TRAMSAC.cpp',
      problemKey: 'TRAMSAC',
      language: 'C++',
      code: `#include <bits/stdc++.h>
using namespace std;

long long dp[1005][105], pref[1005], a[1005];

int main() {
    freopen("TRAMSAC.INP", "r", stdin);
    freopen("TRAMSAC.OUT", "w", stdout);
    int n, k;
    cin >> n >> k;
    for (int i = 1; i <= n; i++) {
        cin >> a[i];
        pref[i] = pref[i - 1] + a[i];
    }
    const long long INF = 1e18;
    for (int i = 0; i <= n; i++)
        for (int j = 0; j <= k; j++) dp[i][j] = INF;
    dp[0][0] = 0;
    for (int j = 1; j <= k; j++)
        for (int i = 1; i <= n; i++)
            for (int t = 0; t < i; t++)
                dp[i][j] = min(dp[i][j], max(dp[t][j - 1], pref[i] - pref[t]));
    cout << dp[n][k];
}`,
      status: 'done',
      analysis: {
        score: 12,
        level: 'Đúng một phần',
        approach: 'Quy hoạch động cơ bản $dp[i][j]$ với mảng cộng dồn.',
        estimatedSubtasks: 'Qua Subtask 1 và 2 (12 điểm); bị TLE và RTE ở Subtask 3.',
        timeComplexity: 'O(N^2 * K)',
        spaceComplexity: 'O(N * K)',
        errors: [
          { type: 'Quá thời gian (TLE)', detail: 'Thuật toán QHĐ 3 vòng lặp $O(N^2 K)$ vượt giới hạn thời gian khi $N = 2\\cdot 10^5$.' },
          { type: 'Tràn mảng / MLE', detail: 'Khai báo `dp[1005][105]` sẽ tràn mảng khi gặp test $N > 1000$.' }
        ],
        codeQuality: 'Cài đặt QHĐ rõ ràng, biết dùng `long long` và `INF = 1e18`.',
        studentFeedback:
          'Em cài đặt rất chắc tay hướng Quy hoạch động ăn trọn điểm Subtask 1–2! Để đạt điểm tuyệt đối, em hãy áp dụng kỹ thuật chặt nhị phân theo đáp án để giảm độ phức tạp xuống $O(N \\log S)$.',
        teacherNotes: 'Tư duy tốt, chỉ cần gợi ý tính đơn điệu.'
      }
    },
    {
      id: 'sub_demo_5',
      studentName: 'Đỗ Hải Đăng',
      fileName: 'TRAMSAC.py',
      problemKey: 'TRAMSAC',
      language: 'Python',
      code: `n, k = map(int, input().split())
a = list(map(int, input().split()))
lo, hi = 0, sum(a)

def ok(cap):
    seg, cur = 1, 0
    for x in a:
        if x > cap: return False
        if cur + x <= cap: cur += x
        else: seg += 1; cur = x
    return seg <= k

while lo < hi:
    mid = (lo + hi) // 2
    if ok(mid): hi = mid
    else: lo = mid + 1
print(lo)`,
      status: 'done',
      analysis: {
        score: 14,
        level: 'Khá tốt',
        approach: 'Chặt nhị phân kết quả bằng Python.',
        estimatedSubtasks: 'Thuật toán đúng nhưng thiếu đọc/ghi tệp TRAMSAC.INP/OUT.',
        timeComplexity: 'O(N log(sum(a)))',
        spaceComplexity: 'O(N)',
        errors: [
          { type: 'Sai I/O', detail: 'Dùng `input()`/`print()` thay vì đọc tệp `TRAMSAC.INP` và ghi `TRAMSAC.OUT`.' },
          { type: 'Phong cách code', detail: 'Nên đặt `lo = max(a)` để thu hẹp khoảng tìm kiếm trên Python.' }
        ],
        codeQuality: 'Code Python gọn, kiểm tra `x > cap` cẩn thận.',
        studentFeedback:
          'Thuật toán của em hoàn toàn chính xác! Chỉ cần bổ sung đọc/ghi tệp `TRAMSAC.INP` và `TRAMSAC.OUT` để không mất điểm đáng tiếc khi chấm trên Themis nhé.',
        teacherNotes: 'Nhắc cả lớp kiểm tra lại I/O tệp.'
      }
    },
    {
      id: 'sub_demo_6',
      studentName: 'Vũ Thảo Vy',
      fileName: 'TRAMSAC.cpp',
      problemKey: 'TRAMSAC',
      language: 'C++',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    freopen("TRAMSAC.INP", "r", stdin);
    freopen("TRAMSAC.OUT", "w", stdout);
    int n, k;
    cin >> n >> k;
    long long sum = 0, mx = 0;
    for (int i = 0; i < n; i++) {
        long long x; cin >> x;
        sum += x; mx = max(mx, x);
    }
    cout << max(mx, (sum + k - 1) / k);
}`,
      status: 'done',
      analysis: {
        score: 2,
        level: 'Sai thuật toán',
        approach: 'Tính trực tiếp cận dưới trung bình $\\max(\\max a_i, \\lceil \\sum a_i / K \\rceil)$.',
        estimatedSubtasks: 'Chỉ đúng ngẫu nhiên một vài trường hợp đặc biệt ($K=1$ hoặc $K=N$).',
        timeComplexity: 'O(N)',
        spaceComplexity: 'O(1)',
        errors: [
          {
            type: 'Lỗi thuật toán',
            detail: 'Các đoạn đường không thể cắt nhỏ nên không thể chia đều tuyệt đối. Với ví dụ `[7,2,5,10,8], K=2`, công thức ra `16` trong khi đáp án đúng là `18`.'
          }
        ],
        codeQuality: 'Code ngắn gọn nhưng chưa đối chiếu lại với ví dụ mẫu của đề bài.',
        studentFeedback:
          'Em mới chỉ tính cận dưới lý thuyết chứ chưa xét ràng buộc chia đoạn nguyên vẹn liên tiếp. Em hãy thử tay lại với Ví dụ 2 (`K=2`) và tiếp cận bằng chặt nhị phân theo đáp án nhé!',
        teacherNotes: 'Cần rèn thêm thói quen chạy tay với Sample trước khi nộp.'
      }
    }
  ];

  return {
    id: 'demo_session_tramsac',
    name: 'Đội tuyển Tin 11 — Bài TRAMSAC (Dữ liệu mẫu)',
    problemId: p.id,
    maxScore: 20,
    problemText,
    referenceSolution: p.solutionIdea,
    simThreshold: 75,
    submissions,
    similarityPairs: [],
    classSummaryMarkdown:
      '### 1. Đánh giá tổng quan\n' +
      '- Trong 6 học sinh làm bài `TRAMSAC`, có **4/6 em** nhận ra đúng hướng chặt nhị phân kết quả, **1 em** làm Quy hoạch động cho Subtask 1–2 và **1 em** nhầm sang công thức chia đều.\n' +
      '- Điểm trung bình lớp đạt **13.3/20**.\n\n' +
      '### 2. Lỗi sai trọng tâm cần chữa trên lớp\n' +
      '- **Tràn kiểu `int`**: Nhấn mạnh kiểm tra tổng $\\sum a_i \\le 2\\cdot 10^{14}$ phải dùng `long long`.\n' +
      '- **Định dạng tệp Themis**: Kiểm tra kỹ `TRAMSAC.INP` / `TRAMSAC.OUT` trước khi nộp.'
  };
}
