## 좌표계 지도 — 3D가 2D가 되는 경로

로봇이 물체를 집으려면 점 하나가 **여러 좌표계**를 거쳐야 합니다.

```
월드(world) ──T_wc──▶ 카메라(camera) ──K──▶ 픽셀(pixel)
     ▲                    ▲
   로봇 베이스(base)     로봇 팔 end-effector
```

- **월드**: 지도·작업장의 기준. 모든 것이 이 안에 산다.
- **베이스**: 로봇 몸통. 월드에 대해 고정(또는 이동).
- **카메라**: 렌즈 중심. 물체가 여기서 보인다.
- **픽셀**: 이미지 평면. $Z$ 가 사라진 2D.

한 점을 옮기는 변환은 **회전 + 이동**입니다. 3D에서 회전은 $3\times3$ 행렬, 이동은 벡터 하나. 이 둘을 한 번에 다루려고 **4×4 동차변환**을 씁니다.

$$T=\begin{bmatrix}R & t\\ 0^\top & 1\end{bmatrix}\in SE(3),\qquad \begin{bmatrix}P'\\1\end{bmatrix}=T\begin{bmatrix}P\\1\end{bmatrix}$$

> **왜 4×4인가** — 이동은 덧셈이라 행렬 곱으로 표현되지 않습니다. 차원을 하나 늘려 $w=1$ 을 붙이면 "회전 후 이동"이 **한 번의 곱**이 되어, 변환을 사슬처럼 곱해 쌓을 수 있습니다. `T_world_cam = T_world_base * T_base_cam`.

<!--slide-->
## SE(3) — 합성과 역변환

여러 변환은 곱으로 합성합니다. **순서가 중요합니다.**

$$T_{AC}=T_{AB}\,T_{BC}$$

해석: "$C$ 의 점을 $B$ 로, 그다음 $A$ 로". 오른쪽부터 적용됩니다.

역변환은 회전이 직교라는 성질 덕분에 매우 간단합니다.

$$T^{-1}=\begin{bmatrix}R^\top & -R^\top t\\ 0^\top & 1\end{bmatrix}$$

$$P_c = R(P_w - C) = RP_w - RC \quad\Longrightarrow\quad t=-RC$$

여기서 두 가지가 실무의 단골 실수입니다.

- $t$ 는 **카메라 위치가 아닙니다**. 카메라 위치 $C$ 와 $t=-RC$ 를 혼동하면 좌표가 거울처럼 뒤집힙니다.
- $T^{-1}$ 의 이동 성분은 $-t$ 가 아니라 $-R^\top t$ 입니다.

> **검산 습관** — 변환을 만들었으면 "카메라 원점 $(0,0,0)$ 을 월드로 보내면 $C$ 가 나오는가"를 항상 확인하세요. $T_{wc}\cdot 0 = t$ 이므로 $C = -R^\top t$ 입니다.

<!--slide-->
## 회전행렬 SO(3) — 9개 숫자, 3개 자유도

$$R^\top R=I,\qquad \det R=+1$$

이 두 조건이 9개 성분 중 6개를 묶어 버립니다. 남는 자유도는 3. 즉 회전행렬은 **중복 표현**이고, 그래서 최적화·보간이 까다롭습니다.

축별 기본 회전(오른손 좌표계, 반시계가 양수):

$$R_z(\psi)=\begin{bmatrix}\cos\psi&-\sin\psi&0\\ \sin\psi&\cos\psi&0\\0&0&1\end{bmatrix},\quad
R_y(\theta)=\begin{bmatrix}\cos\theta&0&\sin\theta\\0&1&0\\ -\sin\theta&0&\cos\theta\end{bmatrix},\quad
R_x(\phi)=\begin{bmatrix}1&0&0\\0&\cos\phi&-\sin\phi\\0&\sin\phi&\cos\phi\end{bmatrix}$$

합성 예: yaw-pitch-roll 은 보통 $R=R_z(\psi)R_y(\theta)R_x(\phi)$ (고정축 기준) 또는 그 역순(물체축 기준). **어느 관례인지 명시하지 않으면 반드시 틀립니다.**

> **능동 vs 수동** — "물체를 돌린다"(능동)와 "좌표계를 돌린다"(수동)는 서로 전치 관계입니다. 라이브러리 문서에서 어느 쪽인지 먼저 확인하세요.

<!--slide-->
## 오일러각과 짐벌락

오일러각은 사람이 읽기 좋습니다. yaw(좌우), pitch(상하), roll(기울기). 문제는 **순서 의존성**과 **특이점**입니다.

pitch가 ±90°에 가까워지면 yaw 축과 roll 축이 같은 방향으로 겹칩니다. 서로 다른 (yaw, roll) 조합이 같은 자세를 만들고, 한 자유도가 사라집니다. 이것이 **짐벌락**입니다.

$$\theta=\pm\tfrac{\pi}{2}\;\Rightarrow\;\text{yaw와 roll의 합만 결정되고 각각은 결정되지 않음}$$

실무에서 이렇게 나타납니다.

- 자세 추정 필터가 특정 구간에서 갑자기 튄다
- 두 자세 사이 보간이 의도와 다른 경로로 돈다
- IK가 해를 못 찾거나 관절이 요동친다

해결은 **쿼터니언(또는 회전벡터, 회전행렬)** 입니다. 단, 사람이 보는 UI에서는 오일러각으로 보여주고 내부 계산은 쿼터니언으로 하는 것이 표준입니다.

> 시각화 탭에서 pitch를 90°까지 올려 보세요. 세 축이 겹치는 순간이 보입니다.

<!--slide-->
## 쿼터니언 — 4개 숫자로 회전을 다루기

$$q=(w,x,y,z),\qquad \|q\|=1$$
$$q=\Big(\cos\tfrac{\theta}{2},\ \sin\tfrac{\theta}{2}\,\hat{u}\Big)$$

축 $\hat u$ 둘레로 $\theta$ 만큼 회전. 벡터 회전은 $v' = q\,v\,q^{*}$ (해밀턴 곱).

- **합성**: $q_{AC}=q_{AB}\otimes q_{BC}$. 행렬 곱과 같은 순서 규칙.
- **정규화**: 곱을 반복하면 크기가 1에서 벗어납니다. 주기적으로 정규화하지 않으면 스케일이 섞입니다.
- **double cover**: $q$ 와 $-q$ 는 같은 회전입니다. 보간·비교 시 부호를 맞춰야 합니다.
- **slerp**: 구면 선형 보간. 두 자세 사이를 등각속도로 잇습니다.

$$\mathrm{slerp}(q_0,q_1,t)=\frac{\sin((1-t)\Omega)}{\sin\Omega}q_0+\frac{\sin(t\Omega)}{\sin\Omega}q_1,\quad \cos\Omega=q_0\cdot q_1$$

> **실무** — 쿼터니언을 오일러각으로 바꿀 때 `atan2` 분기와 $\mathrm{asin}$ 정의역($\pm1$ 클리핑)을 빠뜨리면 조용히 `nan` 이 납니다.

<!--slide-->
## 핀홀 카메라 — 3D를 픽셀로

카메라 좌표 $(X,Y,Z)$ 의 점은 이미지 평면에서 $Z$ 로 나눈 위치에 맺힙니다(닮은꼴 삼각형).

$$u=f_x\frac{X}{Z}+c_x,\qquad v=f_y\frac{Y}{Z}+c_y$$

행렬로:

$$\begin{bmatrix}u\\v\\1\end{bmatrix}\sim K\begin{bmatrix}X\\Y\\Z\\1\end{bmatrix},\qquad
K=\begin{bmatrix}f_x&0&c_x\\0&f_y&c_y\\0&0&1\end{bmatrix}$$

- $f_x, f_y$: 픽셀 단위 초점거리. $\alpha = 2\arctan(w/2f_x)$ 가 수평 화각.
- $c_x, c_y$: 주점(광축이 이미지와 만나는 점). 해상도의 절반과 조금 다릅니다.
- $\sim$: 동차좌표라 스케일은 무시(마지막 성분으로 나눔) — **원근 나눗셈**입니다.

$Z$ 가 크면 물체가 작게, 작으면 크게 보입니다. $Z=0$ 은 정의되지 않으므로 코드에서 반드시 걸러야 합니다.

> **정규화 좌표** — $x=X/Z,\ y=Y/Z$ 로 두면 $K$ 없이 기하를 다룰 수 있습니다. 에피폴라 기하와 번들조정은 대부분 정규화 좌표에서 전개됩니다.

<!--slide-->
## 렌즈 왜곡과 캘리브레이션

실제 렌즈는 핀홀이 아닙니다. OpenCV의 표준 모델은 방사 왜곡 3개 + 접선 왜곡 2개입니다.

$$r^2=x^2+y^2$$
$$x_d=x(1+k_1r^2+k_2r^4+k_3r^6)+2p_1xy+p_2(r^2+2x^2)$$
$$y_d=y(1+k_1r^2+k_2r^4+k_3r^6)+p_1(r^2+2y^2)+2p_2xy$$

- $k_1<0$: 바늘구멍(배럴) 왜곡, $k_1>0$: 술통(핀쿠션)
- $p_1,p_2$: 렌즈-센서 정렬 오차에서 오는 접선 왜곡
- 광각 렌즈는 $k_3$ 까지, 어안은 별도 모델이 필요합니다

**캘리브레이션 절차**: 체커보드를 여러 자세로 촬영 → 코너 검출 → 최적화로 $K$, 왜곡, 각 뷰의 자세를 동시에 추정. 재투영 오차(RMS)가 0.5px 이하면 양호합니다.

> **자주 하는 실수** — 캘리브레이션 후 왜곡 보정을 **한 번만** 하고, 이후 다른 해상도로 리사이즈하면서 $K$ 를 그대로 쓰는 것. 해상도를 바꾸면 $f_x, c_x$ 도 비례해 바뀝니다.

<!--slide-->
## Extrinsic과 좌표계 관례 — 여기서 제일 많이 틀린다

**OpenCV 카메라**: $x$ 오른쪽, $y$ 아래, $z$ 앞(광축). 이미지의 $u,v$ 와 방향이 같습니다.

**ROS REP-103**: $x$ 앞, $y$ 왼쪽, $z$ 위. 로봇 몸체 기준.

**광학 프레임(optical frame)**: ROS에서 카메라를 쓸 때는 `base_link`(x forward)와 `camera_optical`(z forward) 사이 변환이 필요합니다.

$$R_{x\to z}=\begin{bmatrix}0&-1&0\\0&0&-1\\1&0&0\end{bmatrix}$$

즉 ROS 카메라 좌표 $(x,y,z)$ 를 OpenCV 좌표로 옮기면 $(z,\,-x,\,-y)$ 가 됩니다(세부 부호는 관례에 따라 확인).

**Extrinsic** $[R|t]$ 는 월드→카메라 변환입니다. 반대 방향(카메라→월드)이 필요하면 역변환을 씁니다.

> **디버깅 팁** — 축을 하나씩 움직여 보세요. 카메라를 오른쪽으로 옮겼을 때 물체가 이미지에서 왼쪽으로 가야 정상입니다. 반대면 부호나 축이 뒤집힌 것입니다.

<!--slide-->
## 역투영 — 픽셀에서 3D로

깊이 $Z$ 를 알고 있으면 핀홀 식을 뒤집기만 하면 됩니다.

$$X=(u-c_x)\frac{Z}{f_x},\qquad Y=(v-c_y)\frac{Z}{f_y},\qquad Z=Z$$

깊이가 없으면 방향(ray)만 알 수 있습니다.

$$\mathbf{d}=R\,K^{-1}\begin{bmatrix}u\\v\\1\end{bmatrix},\qquad P=C+\lambda\,\mathbf{d}$$

- **스테레오**: $Z=\dfrac{f_x\,b}{d}$ ($b$ 기선, $d$ 시차). 시차 1px 오차가 깊이 오차를 $Z^2$ 에 비례해 키웁니다.
- **RGB-D**: 센서 깊이 + 정렬(align) 필요. 깊이 경계에서 hole과 튐이 생깁니다.
- **평면 가정**: 바닥 평면을 알고 있으면 ray와 평면의 교점으로 3D를 얻습니다.

> **중요** — 깊이 오차는 거리의 제곱으로 커집니다. 5m에서 1cm 오차가 10m에서는 4cm가 됩니다. 로봇 파지에서 멀수록 정밀도가 떨어지는 이유입니다.

<!--slide-->
## 실무 체크리스트와 코드

배포 전에 이 순서로 확인하면 대부분의 좌표 버그를 잡습니다.

1. **단위**: m인가 mm인가 (CAD는 mm, ROS는 m)
2. **관례**: 능동/수동 회전, 행벡터/열벡터, yaw-pitch-roll 순서
3. **방향**: `world→cam` 인가 `cam→world` 인가
4. **타임스탬프**: 카메라·라이다·IMU 동기화 (최대 지연 확인)
5. **검산**: 알려진 점(체커보드 코너)을 넣어 재투영 오차 확인
6. **hand-eye**: $AX=XB$ 풀이 후 실제 그리퍼로 집어 보기

```cpp title="transform_eigen.cpp — 변환 합성과 투영"
#include <Eigen/Dense>
#include <Eigen/Geometry>
#include <iostream>

int main() {
    // 1) 회전: yaw 30°, pitch -10°, roll 5°  (ZYX 순서)
    Eigen::Quaterniond q =
        Eigen::AngleAxisd(30.0 * M_PI / 180.0, Eigen::Vector3d::UnitZ()) *
        Eigen::AngleAxisd(-10.0 * M_PI / 180.0, Eigen::Vector3d::UnitY()) *
        Eigen::AngleAxisd(5.0 * M_PI / 180.0, Eigen::Vector3d::UnitX());

    Eigen::Isometry3d T = Eigen::Isometry3d::Identity();
    T.linear() = q.toRotationMatrix();
    T.translation() = Eigen::Vector3d(0.2, 0.0, 0.5);   // 카메라 위치가 아니라 -R*C 임에 주의

    // 2) 월드 점 → 카메라
    Eigen::Vector3d Pw(0.3, 0.1, 0.0);
    Eigen::Vector3d Pc = T * Pw;

    // 3) 핀홀 투영
    double fx = 615.0, fy = 615.0, cx = 320.0, cy = 240.0;
    if (Pc.z() <= 1e-6) { std::cout << "behind camera\n"; return 0; }
    double u = fx * Pc.x() / Pc.z() + cx;
    double v = fy * Pc.y() / Pc.z() + cy;
    std::cout << "camera: " << Pc.transpose() << "\npixel: " << u << ", " << v << "\n";

    // 4) 역변환 검산: 카메라 원점을 월드로 보내면 카메라 위치
    std::cout << "camera center: " << (T.inverse() * Eigen::Vector3d::Zero()).transpose() << "\n";
}
```

```python title="project.py — numpy로 같은 계산"
import numpy as np

def rot_z(a): c,s = np.cos(a), np.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def rot_y(a): c,s = np.cos(a), np.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def rot_x(a): c,s = np.cos(a), np.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])

R = rot_z(np.radians(30)) @ rot_y(np.radians(-10)) @ rot_x(np.radians(5))
t = np.array([0.2, 0.0, 0.5])

Pw = np.array([0.3, 0.1, 0.0])
Pc = R @ Pw + t
fx = fy = 615.0; cx, cy = 320.0, 240.0
u = fx * Pc[0] / Pc[2] + cx
v = fy * Pc[1] / Pc[2] + cy
print(Pc, u, v)

# 재투영 검증: 정규화 좌표 → 픽셀 → 역투영
x, y = Pc[0]/Pc[2], Pc[1]/Pc[2]
print(fx*x+cx, fy*y+cy)
```

```rust title="transform_nalgebra.rs — Rust"
use nalgebra::{Isometry3, Matrix3, Translation3, UnitQuaternion, Vector3};

fn main() {
    let q = UnitQuaternion::from_euler_angles(5f64.to_radians(), -10f64.to_radians(), 30f64.to_radians());
    let iso = Isometry3::from_parts(Translation3::new(0.2, 0.0, 0.5), q);

    let p_world = Vector3::new(0.3, 0.1, 0.0);
    let p_cam = iso * p_world;

    let (fx, fy, cx, cy) = (615.0, 615.0, 320.0, 240.0);
    if p_cam.z > 1e-6 {
        let u = fx * p_cam.x / p_cam.z + cx;
        let v = fy * p_cam.y / p_cam.z + cy;
        println!("cam={:?} pixel=({:.1},{:.1})", p_cam, u, v);
    }

    // 카메라 중심 = -R^T t
    let c: Vector3<f64> = iso.inverse() * Vector3::zeros();
    let _k = Matrix3::identity();
    println!("camera center = {:?}", c);
}
```

> **과제** — 시각화에서 yaw를 30°, pitch를 −10°로 맞추고 코드의 출력 픽셀과 비교해 보세요. 같은 값이 나오면 좌표계 관례를 제대로 잡은 것입니다.
