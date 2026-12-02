// Minimalist Demo Dataset matching exact VNOJ ~...~ format, "thptdd_" prefix, "|" categories, and 10-test plan

export function createDemoProblem() {
  return {
    id: 'demo_prob_tramsac',
    code: 'thptdd_tramsac',
    title: 'Chia chặng trạm sạc xe điện',
    categories: 'Tìm kiếm nhị phân | Tham lam',
    content: `Trên tuyến cao tốc gồm ~N~ đoạn đường liên tiếp đánh số từ ~1~ đến ~N~. Để đi hết đoạn đường thứ ~i~, một chiếc xe điện tiêu thụ ~a_i~ đơn vị năng lượng.

Ban quản lý muốn chia ~N~ đoạn đường thành không quá ~K~ chặng liên tiếp (mỗi chặng gồm ít nhất ~1~ đoạn đường). Hãy tìm dung lượng pin tối thiểu ~C~ để tồn tại cách chia sao cho tổng năng lượng tiêu thụ của mỗi chặng không vượt quá ~C~.

## Input

- Dòng đầu tiên chứa ~2~ số nguyên dương ~N~ và ~K~ ~(1 \\le K \\le N \\le 2 \\cdot 10^5)~, cách nhau bởi ~1~ dấu cách.
- Dòng thứ hai chứa ~N~ số nguyên dương ~a_1, a_2, \\dots, a_N~ ~(1 \\le a_i \\le 10^9)~.

## Output

Ghi ra một số nguyên duy nhất là dung lượng pin tối thiểu ~C~ tìm được.

## Sample Input 
\`\`\`
5 3
7 2 5 10 8
\`\`\`

## Sample Output 
\`\`\`
14
\`\`\`

## Subtask
- ~30\\%~ số test có ~N \\le 20, a_i \\le 1000~
- ~30\\%~ số test tiếp theo có ~N \\le 1000, a_i \\le 10^6~
- ~40\\%~ số test còn lại không có điều kiện gì thêm

## Note

Giải thích ví dụ: Chia thành ~3~ chặng ~[7, 2, 5]~ (tổng ~14~), ~[10]~ (tổng ~10~) và ~[8]~ (tổng ~8~). Giá trị lớn nhất là ~14~, nhỏ nhất có thể.`,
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
    auto ok = [&](long long cap) {
        int seg = 1;
        long long cur = 0;
        for (long long x : a) {
            if (cur + x <= cap) cur += x;
            else { seg++; cur = x; }
        }
        return seg <= k;
    };
    while (lo < hi) {
        long long mid = lo + (hi - lo) / 2;
        if (ok(mid)) hi = mid;
        else lo = mid + 1;
    }
    cout << lo << '\\n';
    return 0;
}`,
    testPlanNotes: 'Gợi ý 10 test gọn nhẹ chia theo đúng tỉ lệ 30% - 30% - 40% của 3 Subtask trong đề bài.',
    testPlan: [
      { group: 'Subtask 1 (30%)', points: 30, type: 'sample', count: 1, params: 'Sample đề bài', description: 'Ví dụ mẫu trong đề bài' },
      { group: 'Subtask 1 (30%)', points: 30, type: 'edge_min', count: 2, params: 'N=1..20, K=1 hoặc K=N, a_i<=1000', description: 'Biên nhỏ N=1 và ngẫu nhiên Subtask 1' },
      { group: 'Subtask 2 (30%)', points: 30, type: 'anti_greedy', count: 1, params: 'N=500, K=25, có 1 phần tử lớn 10^6', description: 'Bẫy chống chia đều trung bình' },
      { group: 'Subtask 2 (30%)', points: 30, type: 'random', count: 2, params: 'N=800..1000, a_i<=10^6', description: 'Ngẫu nhiên Subtask 2' },
      { group: 'Subtask 3 (40%)', points: 40, type: 'edge_special', count: 2, params: 'N=5000, K=1 và K=N, a_i=10^9', description: 'Kiểm tra tràn kiểu int 32-bit' },
      { group: 'Subtask 3 (40%)', points: 40, type: 'max_constraint', count: 2, params: 'N=10000, a_i<=10^9', description: 'Giới hạn lớn kiểm tra O(N log S)' }
    ],
    generatorScript: `def generate_input(case_type: str, params: str, index_in_row: int, rng) -> str:
    p = (params or "").lower()

    if case_type == "edge_min":
        if index_in_row == 0:
            return "1 1\\n42\\n"
        n = 18
        k = rng.randint(2, 6)
        a = [rng.randint(1, 1000) for _ in range(n)]
        return f"{n} {k}\\n" + " ".join(map(str, a)) + "\\n"

    if case_type == "anti_greedy":
        n, k = 500, 25
        a = [rng.randint(1, 50) for _ in range(n)]
        a[rng.randint(0, n - 1)] = 10**6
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

    n = rng.randint(800, 1000) if "1000" in p else rng.randint(10, 20)
    mx = 10**6 if "10^6" in p else 1000
    k = rng.randint(2, min(100, n))
    a = [rng.randint(1, mx) for _ in range(n)]
    return f"{n} {k}\\n" + " ".join(map(str, a)) + "\\n"
`
  };
}

export function createDemoSession() {
  const p = createDemoProblem();
  const problemText = `${p.title} (${p.code})\nDạng bài: ${p.categories}\n\n${p.content}`;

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
        estimatedSubtasks: 'Đạt trọn vẹn 100% số test (cả 3 Subtask).',
        timeComplexity: 'O(N log S)',
        spaceComplexity: 'O(N)',
        errors: [],
        codeQuality: 'Mã nguồn sạch, dùng long long hợp lý và tối ưu nhập xuất.',
        studentFeedback: 'Bài làm xuất sắc! Em cài đặt chặt nhị phân gọn gàng, xử lý tốt kiểu số nguyên 64-bit và định dạng tệp.',
        teacherNotes: ''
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
        estimatedSubtasks: 'Qua Subtask 1 và 2 (60%); sai ở Subtask 3 do tràn kiểu int.',
        timeComplexity: 'O(N log S)',
        spaceComplexity: 'O(N)',
        errors: [
          { type: 'Tràn số', detail: 'Biến l, r, mid, s dùng kiểu int bị tràn khi tổng vượt 2·10^9 ở Subtask 3.' }
        ],
        codeQuality: 'Cấu trúc hàm rõ ràng nhưng cần chú ý giới hạn dữ liệu.',
        studentFeedback: 'Em nắm vững thuật toán chặt nhị phân! Hãy đổi các biến tổng và cận l, r, mid, s sang long long để đạt điểm tối đa nhé.',
        teacherNotes: ''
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
        approach: 'Chặt nhị phân kết quả kết hợp tham lam.',
        estimatedSubtasks: 'Qua 100% số test.',
        timeComplexity: 'O(N log S)',
        spaceComplexity: 'O(N)',
        errors: [],
        codeQuality: 'Cấu trúc code giống bài của Nguyễn Minh Khôi (đổi tên biến).',
        studentFeedback: 'Thuật toán và cài đặt chính xác, xử lý đầy đủ giới hạn dữ liệu.',
        teacherNotes: ''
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
        approach: 'Quy hoạch động O(N^2 · K).',
        estimatedSubtasks: 'Qua Subtask 1 và 2; quá thời gian và tràn mảng ở Subtask 3.',
        timeComplexity: 'O(N^2 · K)',
        spaceComplexity: 'O(N · K)',
        errors: [
          { type: 'Quá thời gian (TLE)', detail: 'QHĐ 3 vòng lặp vượt thời gian khi N = 2·10^5.' }
        ],
        codeQuality: 'Cài đặt QHĐ rõ ràng, biết dùng long long.',
        studentFeedback: 'Em làm tốt hướng Quy hoạch động cho 2 Subtask đầu! Hãy thử nhận xét tính đơn điệu của đáp án để chuyển sang chặt nhị phân O(N log S) nhé.',
        teacherNotes: ''
      }
    }
  ];

  return {
    id: 'demo_session_tramsac',
    name: 'Lớp 11 Chuyên Tin — Bài TRAMSAC (Mẫu)',
    problemId: p.id,
    maxScore: 20,
    problemText,
    referenceSolution: 'Chặt nhị phân theo đáp án kết hợp kiểm tra tham lam O(N log S), dùng kiểu long long.',
    simThreshold: 75,
    submissions,
    similarityPairs: [],
    classSummaryMarkdown:
      '1. **Tổng quan kết quả lớp**: Đa số học sinh nắm được hướng chặt nhị phân kết quả hoặc quy hoạch động.\n' +
      '2. **Top lỗi sai cần chữa**: Tràn kiểu `int` khi tính tổng mảng lớn tới `2·10^14`.\n' +
      '3. **Gợi ý chữa bài**: So sánh độ phức tạp giữa QHĐ `O(N^2 K)` và chặt nhị phân `O(N log S)`.'
  };
}
