/* sechan study — 열린 단원의 상세 정보(목표·문제집·참고자료·시각화)
 * 슬라이드 본문은 content/units/{id}.md 에서 불러옵니다.
 */
(function () {
  window.STUDY_UNITS = {
    /* ───────────────────────────── AI 원론 ───────────────────────────── */
    'ai-attention': {
      id: 'ai-attention',
      objectives: [
        'Self-Attention을 Q·K·V 행렬 곱으로 직접 손 계산할 수 있다',
        '√d_k 스케일링이 왜 필요한지 분산 관점에서 설명할 수 있다',
        'causal mask와 padding mask가 각각 무엇을 막는지 구분한다',
        'softmax의 야코비안을 거쳐 ∂L/∂Q, ∂L/∂K, ∂L/∂V까지 유도한다',
        'KV cache·FlashAttention이 어떤 비용을 줄이는지 안다'
      ],
      viz: [
        { key: 'attention', title: 'Attention 가중치 히트맵', desc: '토큰 임베딩에서 Q·K를 만들어 실제 softmax(QKᵀ/√d_k)를 계산합니다. 온도·스케일·마스크를 바꾸며 분포가 어떻게 변하는지, 그리고 선택한 토큰이 어디를 보는지 확인하세요.' },
        { key: 'softmax', title: 'Softmax 포화와 √d_k', desc: 'logit 크기를 키우면 최대 확률이 1에 붙고, softmax의 미분(야코비안 대각)은 0으로 사라집니다. 스케일을 나누는 이유가 눈으로 보입니다.' }
      ],
      refs: [
        { title: 'Vaswani et al., Attention Is All You Need (2017)', url: 'https://arxiv.org/abs/1706.03762', note: '원논문. 3.2절 Scaled Dot-Product Attention부터 읽기.' },
        { title: 'The Annotated Transformer (Harvard NLP)', url: 'https://nlp.seas.harvard.edu/annotated-transformer/', note: '논문을 PyTorch 코드로 한 줄씩 옮긴 글.' },
        { title: 'Jay Alammar, The Illustrated Transformer', url: 'https://jalammar.github.io/illustrated-transformer/', note: '그림으로 처음 잡을 때.' },
        { title: 'Dao et al., FlashAttention (2022)', url: 'https://arxiv.org/abs/2205.14135', note: '메모리 IO 관점의 attention 최적화.' },
        { title: 'Su et al., RoPE (2021)', url: 'https://arxiv.org/abs/2104.09864', note: '회전 위치 인코딩.' }
      ],
      quiz: [
        {
          id: 'q1', level: '기초',
          q: 'Self-Attention에서 "지금 이 토큰이 무엇을 찾고 있는가"를 담는 벡터는?',
          options: ['Query (Q)', 'Key (K)', 'Value (V)', 'Positional Encoding'],
          answer: 0,
          explain: 'Q는 질의, K는 각 토큰의 색인, V는 실제로 가져올 내용입니다. q·k 유사도로 가중치를 만들고 그 가중치로 V를 섞습니다.'
        },
        {
          id: 'q2', level: '전공',
          q: 'logit을 √d_k로 나누는 이유로 가장 정확한 것은?',
          options: [
            '계산량을 d_k배 줄이기 위해',
            'q·k 내적의 분산이 d_k에 비례해 커지면 softmax가 포화되어 기울기가 사라지기 때문에',
            'Q와 K의 차원을 맞추기 위해',
            'attention 가중치의 합을 1로 만들기 위해'
          ],
          answer: 1,
          explain: '성분이 독립이고 분산 1이면 내적의 분산은 d_k입니다. √d_k로 나누면 분산이 1로 돌아와 softmax가 적당히 퍼진 상태를 유지하고, 야코비안이 0에 붙지 않습니다.'
        },
        {
          id: 'q3', level: '전공',
          q: '디코더의 self-attention에서 causal mask를 빼면 생기는 문제는?',
          options: [
            '학습이 느려진다',
            '미래 토큰을 보고 다음 토큰을 맞히는 누설이 생겨, 추론 시 조건과 달라진다',
            '파라미터 수가 두 배가 된다',
            'softmax가 정의되지 않는다'
          ],
          answer: 1,
          explain: '학습 때는 정답 문장 전체가 입력되므로 mask가 없으면 위치 i가 i+1 이후를 참조합니다. 추론에서는 미래가 없으니 분포가 어긋납니다(teacher forcing 누설).'
        },
        {
          id: 'q4', level: '전공',
          q: '헤드 수 h를 늘릴 때 d_k = d_model / h 로 두는 이유는?',
          options: [
            '각 헤드가 서로 다른 차원을 보게 하려고',
            '총 연산량과 파라미터를 단일 헤드와 비슷하게 유지하려고',
            '정규화를 피하려고',
            'softmax를 선형으로 바꾸려고'
          ],
          answer: 1,
          explain: 'd_model×d_k 짜리 투영을 h개 쓰면 총 폭이 d_model로 유지됩니다. 표현력은 부분공간을 나눠 얻고, 비용은 거의 그대로입니다.'
        },
        {
          id: 'q5', level: '기초',
          q: '시퀀스 길이 n, 차원 d일 때 표준 self-attention의 시간복잡도는?',
          options: ['O(n·d)', 'O(n·d²)', 'O(n²·d)', 'O(n log n)'],
          answer: 2,
          explain: 'QKᵀ가 n×n을 만들고 각 원소가 d번의 곱셈이라 O(n²d)입니다. 긴 문맥에서 비용이 급증하는 이유입니다.'
        },
        {
          id: 'q6', level: '기초',
          q: '위치 인코딩이 반드시 필요한 이유는?',
          options: [
            'attention이 토큰 순서에 대해 등변(permutation equivariant)이라 순서 정보가 없기 때문',
            'softmax가 순서를 섞기 때문',
            '임베딩 차원이 부족하기 때문',
            '역전파가 위치를 모르기 때문'
          ],
          answer: 0,
          explain: '토큰을 섞어도 attention 출력이 같은 순서로 섞일 뿐이라, 순서를 넣어주지 않으면 "개가 사람을 물었다"와 "사람이 개를 물었다"를 구분할 수 없습니다.'
        },
        {
          id: 'q7', level: '전공',
          q: 'p = softmax([0, 0]) 일 때 ∂p₁/∂z₁ 값은?',
          options: ['0', '0.25', '0.5', '1'],
          answer: 1,
          explain: 'p = [0.5, 0.5]이고 softmax 야코비안은 diag(p) − ppᵀ 이므로 대각 원소는 p₁(1−p₁) = 0.5×0.5 = 0.25 입니다.'
        },
        {
          id: 'q8', level: '대학원',
          q: 'O = A V 에서 ∂L/∂V 를 옳게 쓴 것은? (A는 attention 가중치 행렬)',
          options: ['A ∂L/∂O', 'Aᵀ ∂L/∂O', '∂L/∂O Aᵀ', '(AᵀA)⁻¹ ∂L/∂O'],
          answer: 1,
          explain: '행렬 곱의 역전파는 전치를 곱합니다. ∂L/∂V = Aᵀ (∂L/∂O), ∂L/∂A = (∂L/∂O) Vᵀ 입니다.'
        },
        {
          id: 'q9', level: '대학원',
          q: 'Pre-LN 구조가 Post-LN보다 깊은 모델에서 학습이 안정적인 이유로 가장 알맞은 것은?',
          options: [
            '잔차 경로가 정규화를 거치지 않는 항등 경로에 가까워 기울기가 잘 흐르기 때문',
            '파라미터 수가 적기 때문',
            'attention을 쓰지 않기 때문',
            '학습률을 크게 쓸 수 없기 때문'
          ],
          answer: 0,
          explain: 'Pre-LN은 x + f(LN(x)) 형태라 잔차 스트림이 정규화되지 않은 채로 층을 통과합니다. 그래서 깊은 층에서도 gradient가 항등에 가깝게 전달되고 warmup 의존이 줄어듭니다.'
        },
        {
          id: 'q10', level: '전공',
          q: 'KV cache가 줄여주는 것은?',
          options: [
            '이전 토큰의 K·V 재계산 (대신 메모리 사용이 늘어난다)',
            'attention의 O(n²) 복잡도 자체',
            'softmax 계산',
            '임베딩 테이블 크기'
          ],
          answer: 0,
          explain: '자기회귀 생성에서 매 스텝 모든 토큰의 K·V를 다시 만들지 않고 저장해 둡니다. 연산은 줄지만 시퀀스×층×헤드×d 만큼 메모리를 먹습니다.'
        }
      ]
    },

    /* ───────────────────────────── 비전 · 3D ───────────────────────────── */
    'cv-3d-transform': {
      id: 'cv-3d-transform',
      objectives: [
        '동차변환 T = [R|t]로 회전·이동을 한 번의 행렬 곱으로 합성한다',
        '회전행렬의 직교성과 역변환 공식을 유도해 쓴다',
        '오일러각의 짐벌락과 쿼터니언의 필요성을 설명한다',
        '핀홀 모델로 3D 점을 픽셀 좌표로 투영하고 역투영한다',
        'OpenCV·ROS·광학 좌표계의 축 관례 차이를 구분해 디버깅한다'
      ],
      viz: [
        { key: 'projection', title: '3D 큐브 → 카메라 투영', desc: 'yaw·pitch·roll과 초점거리·거리를 바꾸며 정육면체가 이미지 평면에 어떻게 맺히는지 봅니다. 짐벌락(±90°)에서 축이 겹치는 순간도 직접 만들어 보세요.' },
        { key: 'frames', title: '좌표계 변환 사슬', desc: '월드 → 카메라 → 픽셀 변환을 단계별로 켜고 끄며 한 점이 어느 좌표계에 있는지 추적합니다.' }
      ],
      refs: [
        { title: 'Szeliski, Computer Vision: Algorithms and Applications (2nd ed.)', url: 'https://szeliski.org/Book/', note: '2장(이미지 형성)과 7장(구조로부터의 운동) 무료 공개.' },
        { title: 'Hartley & Zisserman, Multiple View Geometry', url: 'https://www.robots.ox.ac.uk/~vgg/hzbook/', note: '에피폴라 기하의 표준 교재.' },
        { title: 'OpenCV camera calibration 문서', url: 'https://docs.opencv.org/4.x/dc/dbb/tutorial_py_calibration.html', note: '왜곡 계수 k1,k2,p1,p2,k3의 실제 정의.' },
        { title: 'ROS REP-103 (좌표계 관례)', url: 'https://www.ros.org/reps/rep-0103.html', note: 'x forward, y left, z up. 카메라 optical frame과 다릅니다.' },
        { title: 'Eigen: Space transformations', url: 'https://eigen.tuxfamily.org/dox/group__TutorialGeometry.html', note: 'C++에서 Isometry3d·Quaterniond 쓰는 법.' }
      ],
      quiz: [
        {
          id: 'q1', level: '기초',
          q: '회전행렬 R ∈ SO(3)의 역행렬은?',
          options: ['R', 'Rᵀ', '−R', 'R²'],
          answer: 1,
          explain: '직교행렬이라 RᵀR = I 입니다. 역회전은 전치 하나로 끝나고, 수치적으로도 안정적입니다.'
        },
        {
          id: 'q2', level: '전공',
          q: 'T = [[R, t], [0, 1]] 의 역행렬 T⁻¹의 이동 성분은?',
          options: ['−t', 'Rᵀt', '−Rᵀt', '−Rt'],
          answer: 2,
          explain: 'T⁻¹ = [[Rᵀ, −Rᵀt], [0,1]]. 회전을 되돌린 뒤 이동을 되돌리므로 Rᵀ를 곱한 형태입니다. 손으로 유도해 두면 디버깅이 빨라집니다.'
        },
        {
          id: 'q3', level: '기초',
          q: '회전행렬이 만족해야 하는 조건 두 가지는?',
          options: [
            'RᵀR = I, det(R) = 1',
            'RᵀR = I, det(R) = 0',
            'R = Rᵀ, det(R) = −1',
            'R² = I, det(R) = 1'
          ],
          answer: 0,
          explain: '직교성과 det = +1(반사 제외)이 SO(3)의 정의입니다. det = −1이면 거울 반사가 섞입니다.'
        },
        {
          id: 'q4', level: '전공',
          q: '핀홀 모델에서 fx를 2배로 키우면 같은 3D 점의 이미지 위치는?',
          options: [
            '이미지 중심 쪽으로 가까워진다',
            '중심에서 멀어진다(확대된다)',
            '변하지 않는다',
            '세로로만 움직인다'
          ],
          answer: 1,
          explain: 'u = fx·X/Z + cx 이므로 fx가 커지면 중심에서의 거리가 비례해 커집니다. 망원 렌즈처럼 화각이 좁아지고 물체가 크게 보입니다.'
        },
        {
          id: 'q5', level: '전공',
          q: '카메라 좌표계에서 Z = 0 인 점을 투영하면?',
          options: [
            '픽셀 (cx, cy)에 맺힌다',
            '0으로 나누게 되어 정의되지 않는다(무한대)',
            '항상 화면 밖으로 나간다',
            '음수 픽셀이 된다'
          ],
          answer: 1,
          explain: 'u = fx·X/Z + cx 에서 Z=0이면 나눗셈이 불가능합니다. 카메라 평면 위의 점은 투영되지 않으며, 코드에서는 Z > near 로 반드시 걸러야 합니다.'
        },
        {
          id: 'q6', level: '전공',
          q: '오일러각(yaw-pitch-roll)에서 짐벌락이 생기는 조건은?',
          options: [
            'pitch가 ±90°에 가까워져 yaw축과 roll축이 정렬될 때',
            'yaw가 0일 때',
            'roll이 180°일 때',
            '세 각이 모두 45°일 때'
          ],
          answer: 0,
          explain: 'pitch ±90°에서 두 회전축이 겹쳐 한 자유도가 사라집니다. 그래서 자세 표현과 보간에는 쿼터니언(또는 회전벡터)을 씁니다.'
        },
        {
          id: 'q7', level: '기초',
          q: 'OpenCV 카메라 좌표계의 축 방향은?',
          options: [
            'x 오른쪽, y 위, z 앞',
            'x 오른쪽, y 아래, z 앞(광축)',
            'x 앞, y 왼쪽, z 위',
            'x 앞, y 오른쪽, z 아래'
          ],
          answer: 1,
          explain: 'OpenCV는 이미지 좌표(u 오른쪽, v 아래)와 맞추기 위해 x right, y down, z forward를 씁니다. ROS REP-103(x forward, y left, z up)과 다르므로 변환이 필요합니다.'
        },
        {
          id: 'q8', level: '대학원',
          q: '픽셀 (u,v)와 깊이 Z가 주어졌을 때 3D 점의 X 좌표는? (K의 fx, cx 사용)',
          options: [
            'X = (u − cx)·Z / fx',
            'X = (u − cx)·fx / Z',
            'X = (u − cx) / Z',
            'X = fx·Z / (u − cx)'
          ],
          answer: 0,
          explain: 'u = fx·X/Z + cx 를 X에 대해 풀면 X = (u − cx)·Z/fx 입니다. 역투영의 기본 식이고, Y도 같은 형태입니다.'
        },
        {
          id: 'q9', level: '전공',
          q: '쿼터니언을 계속 곱할 때 정규화(norm = 1)가 필요한 이유는?',
          options: [
            '수치 오차로 크기가 변하면 회전이 아닌 스케일 변환이 섞이기 때문',
            '곱셈 속도가 빨라지기 때문',
            '부호가 바뀌기 때문',
            '오일러각으로 변환이 안 되기 때문'
          ],
          answer: 0,
          explain: '단위 쿼터니언만 순수 회전입니다. 반복 곱셈에서 크기가 1에서 벗어나면 벡터가 늘거나 줄어듭니다. q와 −q는 같은 회전이라는 점도 함께 기억하세요.'
        },
        {
          id: 'q10', level: '대학원',
          q: '월드 좌표 P_w를 카메라 좌표로 옮기는 식은? (카메라 중심 C)',
          options: [
            'P_c = R·P_w + t  (t = −R·C)',
            'P_c = Rᵀ·P_w + C',
            'P_c = R·(P_w + C)',
            'P_c = Rᵀ·(P_w − C)'
          ],
          answer: 0,
          explain: 'P_c = R(P_w − C) = R·P_w − R·C 이므로 t = −R·C 입니다. extrinsic [R|t]의 t가 카메라 위치가 아니라 −R·C라는 점이 실무에서 자주 틀리는 부분입니다.'
        }
      ]
    },

    /* ───────────────────────────── 어른 · 시민 교양 ───────────────────────────── */
    'civic-law-health': {
      id: 'civic-law-health',
      objectives: [
        '법률안이 발의되어 법이 되기까지의 단계를 순서대로 말할 수 있다',
        '본회의 의결 정족수와 "통과" 이후 남은 절차를 구분한다',
        '대통령 거부권과 재의결 요건을 안다',
        '뉴스의 "국회 본회의 통과"가 지금 어느 단계인지 판단한다',
        '2026년 건강보험료율로 내 급여에서 빠지는 건보료·장기요양료를 계산한다'
      ],
      viz: [
        { key: 'billflow', title: '법률안 입법 과정 타임라인', desc: '발의부터 공포·시행까지 단계를 눌러 확인합니다. 의원 발의와 정부 제출 경로 차이, 본회의 의결 정족수, 거부권 이후 재의결까지 한 화면에.' },
        { key: 'insurance', title: '건강보험료 계산기 (2026)', desc: '보수월액을 움직여 건강보험료·장기요양보험료의 본인·사업주 부담을 확인합니다. 피부양자 가능성도 함께 체크합니다.' }
      ],
      refs: [
        { title: '대한민국 헌법 제49조 · 제53조', url: 'https://www.law.go.kr/법령/대한민국헌법', note: '의결 정족수와 법률의 공포·재의결 조항 원문.' },
        { title: '국회법 (법률안 심사 절차)', url: 'https://www.law.go.kr/법령/국회법', note: '제79조(발의), 제86조(체계·자구 심사) 등.' },
        { title: '국회 의안정보시스템', url: 'https://likms.assembly.go.kr/bill/main.do', note: '실제 법률안의 심사 단계·회의록을 추적할 수 있습니다.' },
        { title: '보건복지부, 2026년 건강보험료율 7.19% 결정 (2025-08-28)', url: 'https://www.mohw.go.kr/board.es?act=view&bid=0027&list_no=1487279&mid=a10503000000', note: '건정심 의결 보도자료.' },
        { title: '보건복지부, 2026년도 장기요양보험료율 0.9448% (2025-11-04)', url: 'https://www.mohw.go.kr/board.es?act=view&bid=0027&list_no=1487817&mid=a10503010100', note: '건강보험료 대비 13.14%.' },
        { title: '국민건강보험공단', url: 'https://www.nhis.or.kr', note: '내 보험료 조회·피부양자 기준 확인.' }
      ],
      quiz: [
        {
          id: 'q1', level: '기초',
          q: '국회의원이 법률안을 발의할 때 필요한 요건은?',
          options: ['의원 1인', '의원 10인 이상의 찬성', '의원 30인 이상', '소속 정당의 승인'],
          answer: 1,
          explain: '국회법상 의원 10인 이상의 찬성으로 발의합니다. 위원장이 제안하거나 정부가 제출하는 경로도 있습니다.'
        },
        {
          id: 'q2', level: '전공',
          q: '법률안을 의결하는 본회의의 정족수는? (헌법 제49조)',
          options: [
            '재적의원 과반수 출석 + 출석의원 과반수 찬성',
            '재적의원 3분의 2 출석 + 3분의 2 찬성',
            '출석의원 과반수 찬성만 있으면 된다',
            '재적의원 전원 출석 + 전원 찬성'
          ],
          answer: 0,
          explain: '헌법은 특별한 규정이 없는 한 재적 과반수 출석과 출석 과반수 찬성으로 의결한다고 정합니다. 헌법개정안·대통령 거부권 재의결은 더 높은 요건입니다.'
        },
        {
          id: 'q3', level: '기초',
          q: '뉴스에서 "국회 본회의를 통과했다"고 할 때, 그 직후 상태는?',
          options: [
            '즉시 법으로 효력이 발생한다',
            '국회의 의결만 끝난 것이고, 정부 이송 → 공포 절차가 남아 있다',
            '대통령이 서명하면 그때부터 국회 심의가 시작된다',
            '시행령을 만들면 자동으로 폐기된다'
          ],
          answer: 1,
          explain: '국회 통과는 의결 완료입니다. 정부로 이송되어 국무회의 심의를 거쳐 대통령이 공포하고, 특별 규정이 없으면 공포 후 20일이 지나 효력이 생깁니다.'
        },
        {
          id: 'q4', level: '전공',
          q: '대통령이 법률안에 거부권을 행사한 뒤, 국회가 재의결로 확정하려면?',
          options: [
            '재적의원 과반수 출석 + 출석의원 3분의 2 이상 찬성',
            '재적의원 과반수 찬성',
            '출석의원 과반수 찬성',
            '재적의원 3분의 1 찬성'
          ],
          answer: 0,
          explain: '헌법 제53조. 거부권이 있어도 재적 과반수 출석과 출석 3분의 2가 찬성하면 그대로 확정됩니다. 그래서 여소야대 구도에서 숫자 싸움이 됩니다.'
        },
        {
          id: 'q5', level: '전공',
          q: '법제사법위원회의 법률안 심사에서 하는 일은?',
          options: [
            '예산 배분을 결정한다',
            '체계·자구 등 형식적 심사를 하고 본회의 부의 여부를 결정한다',
            '법률안을 최종 공포한다',
            '위헌 여부를 심판한다'
          ],
          answer: 1,
          explain: '소관위 심사를 마친 법률안은 법사위에서 체계·자구 심사를 받습니다. 여기서 부의하지 않기로 하면 사실상 계류될 수 있어 "법사위"가 정치적 관문으로 불립니다.'
        },
        {
          id: 'q6', level: '기초',
          q: '법률의 효력 발생 시점으로 원칙은? (특별한 규정이 없을 때)',
          options: ['공포한 날', '공포 후 20일 경과', '국회 통과일', '시행령 공포일'],
          answer: 1,
          explain: '헌법 제53조 제2항. 부칙에서 "공포한 날부터 시행"처럼 따로 정하면 그에 따릅니다. 그래서 같은 날 통과된 법도 시행일이 제각각입니다.'
        },
        {
          id: 'q7', level: '기초',
          q: '2026년 직장가입자 건강보험료율은?',
          options: ['6.99%', '7.09%', '7.19%', '7.29%'],
          answer: 2,
          explain: '2025년 7.09%에서 0.1%p 인상된 7.19%입니다(2025-08-28 건강보험정책심의위원회 의결). 가입자와 사업주가 절반씩 부담합니다.'
        },
        {
          id: 'q8', level: '전공',
          q: '월 보수 300만 원인 직장가입자가 급여에서 내는 건강보험료(본인 부담)는?',
          options: ['약 107,850원', '약 215,700원', '약 90,000원', '약 122,000원'],
          answer: 0,
          explain: '300만 × 7.19% = 215,700원이 총 보험료이고, 가입자와 사업주가 절반씩이므로 본인은 107,850원입니다. 여기에 장기요양보험료 본인분 약 14,172원이 더해집니다.'
        },
        {
          id: 'q9', level: '전공',
          q: '2026년 장기요양보험료를 건강보험료로 계산하는 방식은?',
          options: [
            '건강보험료의 12.95%',
            '건강보험료의 13.14%',
            '보수월액의 0.9182%',
            '소득의 1%'
          ],
          answer: 1,
          explain: '2026년 장기요양보험료율은 소득 대비 0.9448%이고, 건강보험료 대비로는 13.14%입니다(2025년 12.95%). 보험료 고지서에서 두 줄로 나뉘어 보이는 이유입니다.'
        },
        {
          id: 'q10', level: '전공',
          q: '직장가입자의 피부양자로 등재되면?',
          options: [
            '건강보험료를 절반만 낸다',
            '소득·재산 요건을 충족하면 별도 보험료 없이 급여를 받는다',
            '장기요양보험료만 낸다',
            '보험료가 두 배가 된다'
          ],
          answer: 1,
          explain: '소득(연 2,000만 원 이하 등)과 재산 요건을 충족하면 직장가입자에 얹혀 보험료 없이 가입됩니다. 요건을 넘으면 지역가입자로 전환되어 보험료가 부과됩니다.'
        }
      ]
    }
  };
})();
