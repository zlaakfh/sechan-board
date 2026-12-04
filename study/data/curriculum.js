/* sechan study — 9개 분야 커리큘럼 트리
 * 분야(subject) → 그룹(group) → 단원(unit). ready:true 인 단원만 콘텐츠가 열려 있고,
 * 나머지는 "예정"으로 표시되어 [개설 요청] 버튼으로 클피·클로드에게 넘길 수 있습니다.
 * 레벨: 기초 → 전공 → 대학원 → 논문
 */
(function () {
  const u = (id, title, level, desc, extra) => Object.assign({ id, title, level, desc }, extra || {});

  window.STUDY = {
    version: '2026-12-04.1',
    subjects: [
      {
        id: 'ai', icon: '🧠', name: 'AI 원론', color: '#4f46e5',
        desc: '툴 사용법이 아니라 모델링의 수학. 신경망·역전파·Attention·최적화에서 파운데이션 모델·월드모델까지, 논문을 읽고 재현할 수 있는 뼈대.',
        groups: [
          {
            name: '수학 · 모델링 기초', units: [
              u('ai-math-la', '선형대수 for ML', '기초', '벡터공간·행렬분해·고유값·SVD, 그리고 신경망이 실제로 하는 행렬 연산으로 연결.'),
              u('ai-math-prob', '확률·통계·정보이론', '기초', '확률변수·가우시안·베이즈, 엔트로피·KL·교차엔트로피가 손실함수로 바뀌는 과정.'),
              u('ai-math-opt', '최적화의 기초', '기초', '볼록성·경사·헤시안·제약 최적화, 라그랑주 승수와 KKT까지.'),
              u('ai-math-num', '수치해석과 부동소수점', '전공', 'float32/bf16, 조건수, 언더플로·오버플로, mixed precision이 학습을 망치는 이유.')
            ]
          },
          {
            name: '신경망 · 학습 원론', units: [
              u('ai-mlp', '퍼셉트론에서 MLP까지', '기초', '선형 결합 + 비선형성, 표현력(universal approximation), 깊이가 왜 필요한가.'),
              u('ai-backprop', '역전파와 자동미분', '기초', '계산 그래프, 연쇄법칙, 역모드 자동미분, gradient check를 손으로 해 보기.'),
              u('ai-cv-cnn', 'CNN과 귀납적 편향', '전공', '합성곱·풀링·수용영역, 파라미터 공유, CNN이 이미지에서 강한 이유와 한계.'),
              u('ai-train', '학습 안정화: 초기화·정규화·학습률', '전공', 'Xavier/He, BatchNorm/LayerNorm, dropout, warmup, gradient clipping.'),
              u('ai-attention', 'Transformer Self-Attention', '전공', 'Q·K·V, scaled dot-product, √d_k, mask, multi-head, softmax 역전파까지 유도.', { ready: true, mins: 45 }),
              u('ai-optim2', '최적화 심화: SGD·Adam·스케줄링', '전공', '모멘텀·적응적 학습률, AdamW의 weight decay, LR schedule과 일반화의 관계.')
            ]
          },
          {
            name: '생성모델 · 확률모델', units: [
              u('ai-vae', 'VAE와 잠재변수 모델', '대학원', 'ELBO 유도, 재매개화 트릭, posterior collapse.'),
              u('ai-gan', 'GAN과 적대적 학습', '대학원', 'minimax 목적함수, 모드 붕괴, WGAN·스펙트럴 정규화.'),
              u('ai-diffusion', 'Diffusion · Flow Matching', '대학원', '노이즈 스케줄, score matching, DDIM, 확률흐름 ODE.'),
              u('ai-ar-lm', '자기회귀 언어모델', '대학원', '다음 토큰 예측, perplexity, 샘플링(temperature·top-p), 긴 문맥.')
            ]
          },
          {
            name: '파운데이션 모델 · LLM', units: [
              u('ai-pretrain', '사전학습과 스케일링 법칙', '대학원', '데이터·연산·파라미터의 멱법칙, Chinchilla 최적점, 데이터 품질과 커리큘럼.'),
              u('ai-llm-arch', 'LLM 아키텍처 심화', '대학원', 'MoE·GQA/MQA, RoPE·ALiBi, FlashAttention, KV cache와 서빙 비용.'),
              u('ai-alignment', '정렬: SFT · RLHF · DPO · GRPO', '대학원', '보상모델, PPO, DPO의 목적함수, GRPO와 추론모델 학습.'),
              u('ai-multimodal', '멀티모달 (VLM·오디오·비디오)', '대학원', '비전 인코더-LLM 연결, 이미지 토큰화, 크로스모달 정렬과 환각.'),
              u('ai-agents', '에이전트 · 툴 사용 · 추론', '대학원', 'ReAct, 플래닝, 툴 호출, 장기기억, 평가(에이전트 벤치마크).'),
              u('ai-eval', '평가와 벤치마크 설계', '논문', '데이터 오염, 벤치마크 포화, human eval, 통계적 유의성.')
            ]
          },
          {
            name: 'World Model · 물리 예측', units: [
              u('ai-wm-intro', 'World Model 원론', '대학원', '잠재 상태·전이·관측 모델, 예측 기반 표현학습, model-based RL과의 연결.'),
              u('ai-wm-jepa', 'JEPA 계열 (예측 표현학습)', '논문', '표현공간에서의 예측, 붕괴 방지, I-JEPA·V-JEPA·JEPA4R.'),
              u('ai-wm-video', '비디오 생성 월드모델', '논문', 'Genie·Dreamer·비디오 확산, 시간적 일관성, 상호작용 가능한 세계.'),
              u('ai-wm-physics', '물리·시공간 예측', '논문', '강체·유체 근사, 접촉 예측, 시뮬레이터와의 하이브리드, Sim2Real 갭.')
            ]
          }
        ]
      },

      {
        id: 'cv3d', icon: '🖼️', name: '비전 · 3D', color: '#0891b2',
        desc: '전통 Computer Vision의 원리부터 영상 복원, 카메라·라이다·멀티뷰 융합, NeRF·3D Gaussian Splatting·Occupancy까지 공간을 이해하는 기술.',
        groups: [
          {
            name: '전통 Computer Vision', units: [
              u('cv-image', '영상의 형성과 색', '기초', '센서·노출·색공간, 픽셀과 샘플링, 톤과 화이트밸런스.'),
              u('cv-filter', '필터링과 엣지', '기초', '컨볼루션, 가우시안·소벨, Canny, 주파수 관점의 필터.'),
              u('cv-feature', '특징점 (SIFT · ORB)', '전공', '스케일공간, 키포인트 검출·기술자, 회전·스케일 불변성.'),
              u('cv-match', '매칭 · 호모그래피 · RANSAC', '전공', '기술자 매칭, 이상치 제거, 호모그래피 추정과 실제 실패 사례.'),
              u('cv-calib', '카메라 캘리브레이션과 왜곡', '전공', '핀홀 모델, 내부·외부 파라미터, 방사·접선 왜곡, 체커보드 실습.'),
              u('cv-epipolar', '에피폴라 기하 · 삼각측량', '대학원', '기본행렬·본질행렬, 8-point, 삼각측량, 재투영 오차.'),
              u('cv-sfm', 'SfM과 번들조정', '대학원', '구조와 운동의 동시 추정, BA의 희소 최소제곱, 대규모 재구성.'),
              u('cv-flow', '광류와 스테레오', '전공', 'Lucas-Kanade·Farneback, 밝기 항상성, disparity와 깊이.')
            ]
          },
          {
            name: '화질 · 영상 복원', units: [
              u('cv-restore-intro', '영상 복원 개론', '전공', '노이즈·블러·압축 열화 모델, 역문제와 정규화.'),
              u('cv-sr', 'Super-Resolution', '대학원', '업샘플링·역합성곱, 지각 품질(PSNR vs LPIPS), 실제 열화 대응.'),
              u('cv-denoise', 'Denoising (전통 → 딥러닝)', '전공', 'BM3D, 노이즈 추정, CNN·Transformer denoiser, RAW 도메인.'),
              u('cv-deblur', 'Deblur · Dehaze · 저조도', '대학원', '블러 커널 추정, 비전형 역문제, 저조도 노이즈와 ISP 파이프라인.'),
              u('cv-hdr', 'HDR · 톤매핑 · ISP', '전공', '노출 합성, 톤 커브, 디모자이크·색보정, 실시간 ISP 구조.'),
              u('cv-codec', '압축 · 코덱 (VVC · AV1)', '대학원', '변환·양자화·엔트로피 코딩, 화질 지표, 비디오 스트리밍.')
            ]
          },
          {
            name: '센서 · 멀티뷰 융합', units: [
              u('cv-lidar', '라이다 원리와 포인트클라우드', '전공', 'ToF·회전형/솔리드스테이트, 반사율, 왜곡 보정, 클라우드 정렬.'),
              u('cv-radar-event', '레이더 · 이벤트 카메라', '대학원', 'FMCW 레이더, 도플러, 이벤트 센서의 비동기 특성과 재구성.'),
              u('cv-multiview', '멀티뷰 기하 · 카메라 어레이', '대학원', '어레이 캘리브레이션, 다시점 정합, 라이트필드와 파노라마.'),
              u('cv-fusion', '센서 퓨전 (칼만 · 그래프)', '대학원', '시간 동기화, 공분산 전파, 측정 모델, EKF/UKF/그래프 최적화.'),
              u('cv-bev', 'BEV 인식', '대학원', 'BEV 투영(LSS·BEVFormer), 멀티카메라-라이다 통합, 점유 격자.'),
              u('cv-det3d', '3D 객체 검출', '대학원', '앵커·중심점 기반 검출, 포인트 특징, 추적과 융합.')
            ]
          },
          {
            name: '3D 비전 · 공간 이해', units: [
              u('cv-3d-transform', 'C++·3D 좌표변환', '전공', '회전행렬·쿼터니언·SE(3), 핀홀 투영, 좌표계 관례, Eigen 실습.', { ready: true, mins: 40 }),
              u('cv-pcl', '포인트클라우드 처리 · ICP', '전공', 'KD-tree, 법선 추정, ICP/SVD 정합, GICP·NDT.'),
              u('cv-nerf', 'NeRF', '대학원', '볼류메트릭 렌더링, 위치 인코딩, 계층 샘플링, 학습 비용.'),
              u('cv-3dgs', '3D Gaussian Splatting', '논문', '가우시안 파라미터, 래스터화, 밀도 제어, 실시간 렌더와 편집.'),
              u('cv-occupancy', 'Occupancy · TSDF · 볼륨 매핑', '대학원', '복셀·서명거리장, 융합, 점유 예측과 자율주행 응용.'),
              u('cv-recon', '3D 재구성 (구조광 · MVS)', '대학원', '구조광 원리, 다시점 스테레오, 표면 추출, 텍스처링.'),
              u('cv-pose6d', '6DoF 포즈 추정', '대학원', 'PnP, 특징/학습 기반, 대칭 물체, 손·물체 포즈.'),
              u('cv-slam', '비주얼 SLAM', '대학원', '특징 기반·직접법, 키프레임, 루프 클로저, 맵 재사용.')
            ]
          },
          {
            name: '3D 그래픽스 · 엔진', units: [
              u('gfx-pipeline', '렌더링 파이프라인 기초', '기초', '정점→래스터→프래그먼트, 좌표공간, 깊이와 클리핑.'),
              u('gfx-shader', '셰이더와 GPU 병렬성', '전공', 'GLSL/HLSL, 버텍스·프래그먼트 셰이더, 워크그룹과 메모리.'),
              u('gfx-mesh', '메시 · UV · 법선', '전공', '토폴로지, 노멀맵, LOD, 임포트 파이프라인.'),
              u('gfx-pbr', 'PBR과 조명', '전공', 'BRDF, 에너지 보존, 환경맵, 그림자.'),
              u('gfx-godot', '게임엔진 (Godot) 실전', '전공', '씬·노드, 물리, 스크립트, 익스포트 파이프라인.'),
              u('gfx-perf', '실시간 렌더 최적화', '대학원', '배칭·인스턴싱, 오클루전 컬링, GPU 프로파일링.')
            ]
          }
        ]
      },

      {
        id: 'robot', icon: '🤖', name: '로봇 공학', color: '#7c3aed',
        desc: '기구학·동역학·제어에서 SLAM·경로계획, 그리고 RL·VLA·Sim2Real·Isaac Sim·ROS 2·Jetson까지 — 피지컬 AI의 전신.',
        groups: [
          {
            name: '기구학 · 동역학', units: [
              u('rb-transform', '강체변환과 DH 파라미터', '기초', '회전·이동의 합성, 동차변환, DH 규약으로 로봇 팔 모델링.'),
              u('rb-fk', '정기구학', '전공', '관절각→말단 자세, 프레임 체인, 수치 검증.'),
              u('rb-ik', '역기구학', '전공', '해석해 vs 수치해(뉴턴·자코비안), 다중해와 특이점.'),
              u('rb-jacobian', '자코비안과 특이점', '전공', '속도 매핑, 힘 전달, 특이점 근처 거동과 damping.'),
              u('rb-dynamics', '로봇 동역학', '대학원', '라그랑주·뉴턴-오일러, 관성행렬, 중력·코리올리 보상.'),
              u('rb-force', '임피던스 · 힘 제어', '대학원', '힘/토크 제어, 어드미턴스, 접촉 작업과 안전.')
            ]
          },
          {
            name: '인지 · SLAM · 계획', units: [
              u('rb-slam-intro', 'SLAM 기초', '전공', '확률적 상태추정, EKF-SLAM, 그래프 SLAM, 루프 클로저.'),
              u('rb-loam', 'LiDAR SLAM (LOAM 계열)', '대학원', '특징 추출, 스캔 정합, 지도 관리, 반복 이동 로봇.'),
              u('rb-vio', 'VIO · 정밀 측위', '대학원', 'IMU 사전적분, 시각-관성 융합, GNSS 결합.'),
              u('rb-map', '지도 표현 (TSDF · 점유격자)', '전공', '복셀 해상도, 융합, 내비게이션용 코스트맵.'),
              u('rb-plan', '경로계획 (A* · RRT · OMPL)', '전공', '격자/샘플링 기법, 운동학 제약, 동적 장애물.'),
              u('rb-mpc', 'MPC · WBC', '대학원', '예측 지평, 제약 최적화, 전신 제어와 접촉 힘 분배.'),
              u('rb-ad', '자율주행 스택', '대학원', '인지-측위-판단-제어 파이프라인, 안전 설계, 시뮬레이션 검증.')
            ]
          },
          {
            name: '강화학습 · 피지컬 AI', units: [
              u('rb-rl-basic', 'RL 기초 (MDP · 벨만)', '전공', '상태·행동·보상, 가치함수, 벨만 방정식, 탐험과 이용.'),
              u('rb-rl-pg', '정책경사 (REINFORCE · PPO)', '대학원', '정책 그래디언트 정리, advantage, clip, 연속 행동.'),
              u('rb-rl-off', '오프폴리시 (SAC · TD3)', '대학원', 'Q-learning의 연속 확장, replay, 안정화 트릭.'),
              u('rb-rl-model', '모델기반 RL · 월드모델', '대학원', '학습된 모델로 계획, Dreamer, 모델 오차 누적.'),
              u('rb-rlhf-grpo', 'RLHF · GRPO (LLM 정렬)', '대학원', '보상모델·선호학습, GRPO의 그룹 상대 이점, 추론모델.'),
              u('rb-sim2real', 'Sim2Real · 도메인 랜덤화', '논문', '물리·센서·지연 랜덤화, 시스템 식별, 현실 갭 측정.'),
              u('rb-isaac', 'Isaac Sim · Isaac Lab', '전공', 'USD 씬, 물리 시뮬, GPU 병렬 강화학습, 합성데이터.'),
              u('rb-vla', 'VLA (RT-2 · π0 · OpenVLA)', '논문', '비전-언어-행동 모델, 행동 토큰화, 일반화와 안전.'),
              u('rb-il', '모방학습 (ACT · Diffusion Policy)', '대학원', '텔레오퍼레이션 데이터, 행동 청크, 확산 정책.'),
              u('rb-jetson', 'Jetson 엣지 추론 · 배포', '전공', 'TensorRT, 양자화, 실시간 파이프라인, 전력·발열.'),
              u('rb-ros2', 'ROS 2 실전', '전공', '노드·토픽·서비스·액션, QoS, launch, 실로봇 통합.')
            ]
          }
        ]
      },

      {
        id: 'ee', icon: '⚡', name: '전자 · 전기', color: '#d97706',
        desc: '회로이론·전자회로에서 신호와 시스템, 모터 제어(FOC), 전력전자·전원 설계까지 — 하드웨어를 직접 다루는 전기적 기초.',
        groups: [
          {
            name: '회로 · 전자', units: [
              u('ee-circuit', '회로이론 (DC · AC)', '기초', '키르히호프 법칙, 테브난, 과도응답, 페이저와 임피던스.'),
              u('ee-analog', '전자회로 (다이오드·BJT·MOSFET)', '전공', '소신호 모델, 바이어스, 증폭기, 스위칭 소자.'),
              u('ee-opamp', 'OPAMP · 아날로그 설계', '전공', '연산증폭기 응용, 필터, 노이즈, 센서 신호 조정.'),
              u('ee-digital', '디지털 논리 · FPGA', '전공', '조합/순차 논리, 타이밍, HDL, FPGA 구현 흐름.'),
              u('ee-em', '전자기학', '전공', '맥스웰 방정식, 전송선, 안테나 기초, 접지와 노이즈.')
            ]
          },
          {
            name: '신호 · 제어', units: [
              u('ee-signal', '신호와 시스템 (푸리에·라플라스)', '전공', 'LTI 시스템, 주파수 응답, 변환의 의미와 응용.'),
              u('ee-dsp', '디지털 신호처리', '전공', '샘플링·에일리어싱, FIR/IIR, FFT, 실시간 필터 구현.'),
              u('ee-control', '제어공학 (고전)', '전공', '전달함수, 안정도, PID, 보드선도와 실제 튜닝.'),
              u('ee-state', '상태공간 · 칼만필터', '대학원', '상태방정식, 관측가능성, LQR, 칼만필터 유도.'),
              u('ee-motor', '모터 제어 (FOC · BLDC/PMSM)', '대학원', 'd-q 변환, 전류 루프, 엔코더·홀센서, 토크 리플.')
            ]
          },
          {
            name: '전력 · 전원', units: [
              u('ee-power', '전력전자 (컨버터·인버터)', '대학원', '벅·부스트, PWM, 스위칭 손실, 데드타임.'),
              u('ee-smps', 'SMPS · 전원 설계', '전공', '토폴로지 선택, 인덕터·커패시터, 리플, 열 설계.'),
              u('ee-battery', '배터리 · BMS', '전공', '셀 특성, 충방전, SOC/SOH 추정, 보호회로.'),
              u('ee-drive', '전동기 · 구동계', '전공', '토크-속도 특성, 감속기 매칭, 백래시와 강성.'),
              u('ee-emc', 'EMC · 접지 · 차폐', '대학원', '방사·전도 노이즈, 그라운드 루프, 케이블 처리.')
            ]
          }
        ]
      },

      {
        id: 'mech', icon: '⚙️', name: '기계 공학', color: '#0f766e',
        desc: '정역학·동역학·재료에서 기구학·진동, 설계·FEA까지 — 로봇과 기계를 물리적으로 이해하고 계산하는 힘.',
        groups: [
          {
            name: '기초 역학', units: [
              u('me-stat', '정역학', '기초', '힘·모멘트 평형, 트러스·프레임, 마찰, 무게중심.'),
              u('me-dyn', '동역학', '전공', '입자·강체 운동, 뉴턴-오일러, 에너지·운동량, 충돌.'),
              u('me-solid', '재료역학', '전공', '응력·변형률, 굽힘·비틀림, 좌굴, 피로.'),
              u('me-thermo', '열역학', '전공', '상태량, 사이클, 열전달 기초, 발열과 냉각 설계.'),
              u('me-fluid', '유체역학 기초', '전공', '베르누이, 점성, 관내 유동, 유압 액추에이터.')
            ]
          },
          {
            name: '기구 · 진동', units: [
              u('me-kine', '기구학 (링크·캠·기어)', '전공', '자유도, 4절 링크, 캠 프로파일, 기어열 설계.'),
              u('me-vib', '기계진동', '대학원', '1·다자유도 진동, 고유진동수, 감쇠, 공진 회피.'),
              u('me-mech-design', '로봇 메커니즘 설계', '대학원', '직렬·병렬 구조, 구동 배치, 백드라이버빌리티, 강성.'),
              u('me-mbd', '멀티바디 동역학', '대학원', '구속 조건, 접촉, 시뮬레이션 안정성.')
            ]
          },
          {
            name: '설계 · 제작', units: [
              u('me-tol', '기계설계 · 공차', '전공', '치수공차·끼워맞춤, GD&T, 조립성과 원가.'),
              u('me-cad', 'CAD · 도면', '기초', '3D 모델링, 2D 도면, BOM, 제작 발주.'),
              u('me-fea', 'FEA (유한요소)', '대학원', '요소·메시, 경계조건, 응력 집중, 해석 결과 읽기.'),
              u('me-material', '재료 · 가공', '전공', '금속·플라스틱 선택, CNC·3D프린팅, 표면처리.'),
              u('me-rel', '신뢰성 · 고장분석', '대학원', 'FMEA, 수명 시험, 고장 모드 추적.')
            ]
          }
        ]
      },

      {
        id: 'hw', icon: '🔌', name: '하드웨어 · 임베디드', color: '#be123c',
        desc: 'MCU·인터럽트·DMA에서 CAN/I2C/SPI, RTOS, Jetson 엣지 AI, PCB·신호무결성까지 — 코드가 실제로 돌아가는 몸체.',
        groups: [
          {
            name: 'MCU 기초', units: [
              u('hw-mcu', 'MCU 아키텍처 · 메모리맵', '기초', '코어·주변장치·플래시, 레지스터, 스타트업 코드.'),
              u('hw-gpio', 'GPIO · 인터럽트', '기초', '풀업/풀다운, 디바운싱, ISR 설계와 우선순위.'),
              u('hw-timer', '타이머 · PWM · ADC', '전공', '프리스케일러, 캡처·비교, PWM 해상도, ADC 노이즈.'),
              u('hw-dma', 'DMA · 링버퍼', '전공', '전송 경로, 캐시 일관성, 더블 버퍼링, CPU 부하 측정.'),
              u('hw-lowpower', '저전력 설계', '전공', '슬립 모드, 전력 예산, 웨이크업 소스.')
            ]
          },
          {
            name: '통신 버스', units: [
              u('hw-uart', 'UART · I2C · SPI', '기초', '타이밍, 풀업, 클럭 극성, 디버깅과 노이즈.'),
              u('hw-can', 'CAN · CAN-FD · J1939', '전공', '중재, 프레임 구조, 오류 처리, 차량·로봇 버스 설계.'),
              u('hw-ethercat', 'EtherCAT · 산업용 통신', '대학원', '실시간 사이클, 분산 클럭, 모션 제어 연동.'),
              u('hw-wireless', '무선 (BLE · LoRa · Wi-Fi)', '전공', '링크 버짓, 지연, 페어링, 현장 간섭.'),
              u('hw-debug', '시리얼 디버깅 · 계측', '전공', '로직 분석기, 오실로스코프, 프로토콜 디코딩.')
            ]
          },
          {
            name: 'RTOS · 펌웨어', units: [
              u('hw-rtos', 'RTOS (FreeRTOS · Zephyr)', '전공', '태스크·스케줄링, 뮤텍스, 우선순위 역전, 지연 측정.'),
              u('hw-boot', '링커 · 부트로더 · OTA', '대학원', '메모리 배치, 리로케이션, A/B 업데이트, 롤백.'),
              u('hw-test', '펌웨어 테스트 · JTAG', '전공', 'HIL, 유닛 테스트, 브레이크포인트, 폴트 분석.'),
              u('hw-cpp', '임베디드 C/C++ 패턴', '전공', 'volatile, 정적 할당, 상태머신, HAL 추상화.')
            ]
          },
          {
            name: '엣지 AI · Jetson', units: [
              u('hw-jetson', 'Jetson 플랫폼 (Orin · JetPack)', '전공', '보드 구성, 전력 모드, 카메라·PCIe, 열 설계.'),
              u('hw-tensorrt', 'TensorRT · 양자화', '대학원', '그래프 최적화, FP16/INT8, 정확도-속도 트레이드오프.'),
              u('hw-gstreamer', '센서 파이프라인 (GStreamer)', '전공', '카메라 캡처, 인코딩, 지연 최소화, 멀티스트림.'),
              u('hw-ros-jetson', 'ROS 2 on Jetson', '전공', 'DDS 튜닝, 실시간 스레드, 실제 배포 체크리스트.'),
              u('hw-thermal', '전력 · 발열 설계', '전공', '소비전력 예산, 방열, 스로틀링 대응.')
            ]
          },
          {
            name: '보드 · 신호', units: [
              u('hw-pcb', 'PCB 설계 · 임피던스', '대학원', '스택업, 차동쌍, 리턴 패스, 레이아웃 리뷰.'),
              u('hw-si', '신호무결성 · EMC', '대학원', '반사·크로스토크, 아이패턴, EMI 대책.'),
              u('hw-power', '전원 시퀀싱 · 보호회로', '전공', 'LDO·DC-DC, 인러시, ESD·과전류 보호.'),
              u('hw-sensor', '센서 인터페이스', '전공', '아날로그·디지털 센서, 캘리브레이션, 노이즈 대책.')
            ]
          }
        ]
      },

      {
        id: 'cs', icon: '💻', name: '소프트웨어 · CS', color: '#2563eb',
        desc: 'OS·네트워크·자료구조/알고리즘·컴퓨터구조·동시성·분산 — 컴공 전공 과목을 실무 감각과 함께.',
        groups: [
          {
            name: '기초', units: [
              u('cs-ds', '자료구조', '기초', '배열·해시·트리·힙·그래프, 실제 라이브러리 구현과 복잡도.'),
              u('cs-algo', '알고리즘', '전공', '정렬·탐색·DP·그리디·그래프, 증명과 복잡도 분석.'),
              u('cs-discrete', '이산수학', '기초', '논리·집합·관계·귀납법, 확률과 조합.')
            ]
          },
          {
            name: '시스템', units: [
              u('cs-arch', '컴퓨터구조', '전공', '파이프라인, 캐시 계층, 명령어 집합, 메모리 모델.'),
              u('cs-os', '운영체제', '전공', '프로세스·스케줄링, 가상메모리, 파일시스템, 시스템 콜.'),
              u('cs-compiler', '컴파일러', '대학원', '어휘·구문 분석, 중간표현, 최적화, 코드 생성.'),
              u('cs-memory', '메모리 · 캐시 성능', '전공', '지역성, 캐시 미스, false sharing, 메모리 정렬.')
            ]
          },
          {
            name: '네트워크 · 분산', units: [
              u('cs-net', '네트워크 (TCP/IP)', '전공', '계층, 혼잡제어, 지연·손실, 소켓과 실제 튜닝.'),
              u('cs-concurrency', '동시성 · 병렬', '전공', '락·원자성·메모리 배리어, 스레드 풀, 레이스 디버깅.'),
              u('cs-dist', '분산 시스템', '대학원', '합의(Raft), 복제, 일관성 모델, 장애 허용.'),
              u('cs-db', '데이터베이스', '전공', '정규화, 인덱스, 트랜잭션·격리수준, 쿼리 계획.')
            ]
          },
          {
            name: '개발 · 품질', units: [
              u('cs-se', '소프트웨어공학 · 테스트', '전공', '설계 원칙, 리팩터링, 테스트 전략, 코드 리뷰.'),
              u('cs-security', '보안 기초', '전공', '암호 기초, 인증·인가, 취약점 유형, 시크릿 관리.'),
              u('cs-perf', '성능 프로파일링', '전공', '프로파일러 사용, 병목 찾기, 측정 기반 최적화.')
            ]
          }
        ]
      },

      {
        id: 'code', icon: '⌨️', name: '코딩 실습', color: '#475569',
        desc: 'C++ · Python · Rust. 노트북에서 넓게, 폰에서는 훑어보기 — 읽고, 실행하고, 직접 고치는 실습실.',
        groups: [
          {
            name: 'C++', units: [
              u('cpp-basic', 'C++ 기초 문법', '기초', '타입·참조·포인터, 함수, 클래스, 컴파일과 링크.'),
              u('cpp-modern', '모던 C++ (RAII · 스마트포인터)', '전공', '이동 의미론, unique_ptr/shared_ptr, 람다, const 정확성.'),
              u('cpp-stl', 'STL · 템플릿', '전공', '컨테이너·이터레이터·알고리즘, 템플릿과 concepts.'),
              u('cpp-perf', 'C++ 성능 · 캐시 · SIMD', '대학원', '메모리 레이아웃, 벡터화, 프로파일링, 실시간 제약.'),
              u('cpp-build', 'CMake · 빌드 시스템', '전공', '타깃·의존성, 크로스 컴파일, 디버그/릴리즈 설정.')
            ]
          },
          {
            name: 'Python', units: [
              u('py-basic', 'Python 기초', '기초', '자료형·함수·클래스, 예외, 가상환경과 패키지.'),
              u('py-numpy', 'NumPy · Pandas', '전공', '벡터화, 브로드캐스팅, 데이터프레임, 성능 함정.'),
              u('py-auto', '스크립트 자동화', '전공', '파일·크롤링·API 호출, 스케줄링, 로그 설계.'),
              u('py-quality', '타입힌트 · 테스트', '전공', 'mypy, pytest, fixture, 리팩터링 안전망.')
            ]
          },
          {
            name: 'Rust', units: [
              u('rs-own', 'Rust 소유권 · borrow', '전공', '이동·대여·수명, 소유권이 만드는 안전성.'),
              u('rs-error', '에러처리 · 트레이트', '전공', 'Result/Option, 제네릭·트레이트, 에러 설계.'),
              u('rs-async', 'async · Tokio', '대학원', 'Future, 런타임, 동시성 패턴, 백프레셔.'),
              u('rs-ffi', 'FFI · 임베디드 (no_std)', '대학원', 'C 연동, unsafe 경계, 임베디드 Rust.')
            ]
          },
          {
            name: '실전 도구', units: [
              u('git-basic', 'git · 협업 워크플로', '기초', '브랜치·머지·리베이스, PR 리뷰, 충돌 해결.'),
              u('dbg-basic', '디버깅 (gdb · lldb)', '전공', '브레이크포인트, 메모리 검사, 코어 덤프 분석.'),
              u('cpp-ros2', 'ROS 2 C++ 노드 만들기', '전공', '퍼블리셔·서브스크라이버, 파라미터, launch 파일.'),
              u('pybind', 'pybind11 · 파이썬-C++ 바인딩', '대학원', 'C++ 성능을 파이썬에서, GIL과 데이터 공유.'),
              u('ci-basic', 'CI/CD · 테스트 자동화', '전공', 'GitHub Actions, 린트·테스트·배포 파이프라인.')
            ]
          }
        ]
      },

      {
        id: 'civic', icon: '🏛️', name: '어른 · 시민 교양', color: '#b45309',
        desc: '법·세금·보험·부동산·노동. 뉴스에서 "국회 본회의 통과"가 나올 때 그게 무슨 뜻인지, 내 통장에서 왜 이 돈이 나가는지 아는 것.',
        groups: [
          {
            name: '법 · 제도', units: [
              u('civic-law-health', '법이 되는 과정 + 건강보험료의 구조', '기초', '발의→위원회→본회의→공포의 실제 절차와, 급여에서 빠지는 건보료·장기요양료 계산.', { ready: true, mins: 40 }),
              u('civic-constitution', '헌법 · 기본권', '기초', '권력구조, 기본권 제한의 한계, 위헌법률심판.'),
              u('civic-contract', '계약 · 전세 · 월세 법', '전공', '계약 성립·해제, 보증금 보호, 확정일자·전입신고.'),
              u('civic-labor', '근로기준법', '전공', '근로계약, 임금·수당, 해고 제한, 연차와 휴일.'),
              u('civic-criminal', '형사절차 · 경찰', '전공', '수사·기소·재판, 진술권, 변호인 선임.'),
              u('civic-consumer', '소비자 · 개인정보 보호', '기초', '청약철회, 환불 분쟁, 개인정보 수집·이용 동의.')
            ]
          },
          {
            name: '돈과 세금', units: [
              u('civic-tax', '소득세 · 연말정산', '전공', '과세표준·공제, 원천징수, 연말정산 실전 체크.'),
              u('civic-vat', '부가세 · 사업소득', '전공', '부가세 구조, 사업자 유형, 3.3% 원천징수.'),
              u('civic-pension', '국민연금', '기초', '가입·납부, 수급 요건, 추납과 반납.'),
              u('civic-insurance', '고용 · 산재보험 · 실업급여', '전공', '고용보험료, 수급 자격, 실업급여 계산.'),
              u('civic-save-tax', 'ISA · 연금저축 · IRP 세제', '전공', '세액공제 한도, 과세이연, 중도해지 리스크.'),
              u('civic-credit', '신용 · 대출 · DSR', '전공', '신용점수, 금리 구조, DSR·LTV 규제, 대환.')
            ]
          },
          {
            name: '부동산', units: [
              u('civic-cheongyak', '청약 제도', '전공', '가점·추첨, 특별공급, 자격과 당첨 후 절차.'),
              u('civic-deed', '등기 · 권리분석', '전공', '등기부등본 읽기, 근저당·가압류, 말소기준권리.'),
              u('civic-jeonse', '전세계약 체크리스트', '기초', '시세·보증보험, 특약, 잔금일 확인 사항.'),
              u('civic-redev', '재건축 · 재개발', '대학원', '안전진단, 조합, 분담금, 입주권과 권리가액.'),
              u('civic-holding-tax', '보유세 (재산 · 종부세)', '전공', '공시가격, 공정시장가액비율, 세부담 상한.'),
              u('civic-inherit', '상속 · 증여', '대학원', '상속세·증여세 계산, 공제, 신고 기한과 분쟁.')
            ]
          },
          {
            name: '시민 · 사회', units: [
              u('civic-election', '선거 · 정당', '기초', '선거구·비례대표, 공약 읽기, 정치자금.'),
              u('civic-budget', '정부 조직 · 예산', '전공', '부처 역할, 예산 편성·심의, 추경의 의미.'),
              u('civic-stats', '통계 · 지표 읽기', '전공', 'CPI·실업률·GDP, 지표의 함정과 계절조정.'),
              u('civic-news', '뉴스 · 팩트체크', '기초', '보도자료와 기사의 차이, 1차 자료 찾기.'),
              u('civic-info', '노동권 · 정보공개청구', '전공', '정보공개청구 실습, 권리구제 절차.')
            ]
          }
        ]
      }
    ]
  };

  /* 평탄화: 단원 id → {subject, group, unit} 조회용 */
  const index = {};
  let total = 0, ready = 0;
  for (const s of window.STUDY.subjects) {
    for (const g of s.groups) {
      for (const unit of g.units) {
        unit.subjectId = s.id;
        unit.groupName = g.name;
        index[unit.id] = { subject: s, group: g, unit };
        total++;
        if (unit.ready) ready++;
      }
    }
  }
  window.STUDY.index = index;
  window.STUDY.total = total;
  window.STUDY.readyTotal = ready;
})();
