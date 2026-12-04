## 왜 Transformer인가 — 순차에서 병렬로

순환 신경망(RNN)은 토큰을 **하나씩** 먹습니다. 상태 갱신이 $h_t = f(h_{t-1}, x_t)$ 처럼 이전 상태에 묶여 있어서, 문장 길이 $n$ 에 대해 $n$ 번의 순차 연산이 필요합니다. GPU는 수천 개의 코어를 동시에 쓰는 장비인데, RNN은 그 코어들을 거의 놀립니다.

더 큰 문제는 **거리**입니다. 1번 토큰의 정보가 100번 토큰에 닿으려면 100번의 곱을 거칩니다. 역전파도 같은 경로를 되돌아오므로 기울기가 곱해지며 사라지거나 폭발합니다.

Self-Attention은 이 둘을 한 번에 바꿉니다.

- **경로 길이 $O(1)$**: 어떤 토큰이든 다른 토큰을 한 번의 내적으로 본다.
- **병렬화**: 모든 위치 쌍의 유사도를 행렬곱 $QK^\top$ 한 번으로 계산한다.
- **대가**: $O(n^2)$ 의 연산·메모리, 그리고 **순서 정보가 사라진다**(뒤에서 위치 인코딩으로 해결).

$$\mathrm{Attention}(Q,K,V)=\mathrm{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}}\right)V$$

> **한 줄 정의** — attention은 "미분 가능한 소프트 검색"입니다. 각 토큰이 질의(Q)를 들고 전체 색인(K)을 훑어 관련도만큼 내용(V)을 가져옵니다.

Transformer 블록은 이 attention 하나가 아니라 **attention + FFN + residual + normalization**의 묶음입니다. 이 단원은 그중 심장인 attention을 분해하고, 마지막에 역전파까지 손으로 따라갑니다.

<!--slide-->
## 텐서와 표기 — 무엇이 학습되는가

입력 시퀀스를 행렬로 둡니다. 토큰 $n$ 개, 임베딩 차원 $d$.

$$X \in \mathbb{R}^{n \times d}$$

학습되는 것은 **세 개의 투영 행렬**입니다.

$$W^Q,\; W^K \in \mathbb{R}^{d \times d_k}, \qquad W^V \in \mathbb{R}^{d \times d_v}$$

$$Q = XW^Q,\qquad K = XW^K,\qquad V = XW^V$$

- $Q$ (Query): "나는 무엇을 찾고 있는가"
- $K$ (Key): "나는 어떤 색인을 가졌는가"
- $V$ (Value): "나를 선택하면 무엇을 내주는가"

실제 구현에서는 배치 $b$, 헤드 $h$ 를 붙여 4차원 텐서로 다룹니다.

| 텐서 | 모양 | 의미 |
|---|---|---|
| $X$ | $(b, n, d)$ | 토큰 임베딩 + 위치 |
| $Q,K$ | $(b, h, n, d_k)$ | 헤드별 질의·색인 |
| $V$ | $(b, h, n, d_v)$ | 헤드별 내용 |
| $S=QK^\top/\sqrt{d_k}$ | $(b, h, n, n)$ | 위치 쌍별 점수 |
| $A=\mathrm{softmax}(S)$ | $(b, h, n, n)$ | attention 가중치(각 행 합 1) |

> **주의** — $d_k \neq d$ 인 것이 정상입니다. multi-head에서 $d_k = d/h$ 로 쪼개기 때문입니다. 이 표의 모양을 손으로 그릴 수 있으면 구현 버그의 절반은 예방됩니다.

<!--slide-->
## Scaled dot-product attention — 손으로 계산해 보기

토큰 두 개($i=1,2$), 차원 $d_k=2$ 인 장난감 예시로 전체 과정을 따라가 봅시다.

$$q_1 = (1, 0),\quad k_1 = (1, 0),\quad k_2 = (0, 1)$$

1. **점수**: $q_1\cdot k_1 = 1$, $q_1\cdot k_2 = 0$
2. **스케일**: $\sqrt{d_k}=\sqrt{2}\approx 1.414$ 로 나누면 $(0.707,\ 0)$
3. **softmax**: $e^{0.707}=2.028$, $e^{0}=1$ → 합 $3.028$ → $(\;0.670,\ 0.330\;)$
4. **가중합**: $o_1 = 0.670\,v_1 + 0.330\,v_2$

즉 1번 토큰은 자기 자신을 67%, 2번 토큰을 33% 참조합니다. 스케일을 빼면 $(e^1, e^0)=(2.718,1)$ → $(0.731, 0.269)$ 로 조금 더 날카로워집니다. 차원이 커지면 이 차이가 **극단적**으로 벌어집니다(다음 슬라이드).

행렬 형태로 쓰면 전부 한 줄입니다.

$$S = \frac{QK^\top}{\sqrt{d_k}},\qquad A=\mathrm{softmax}_{\text{row}}(S),\qquad O = AV$$

> **softmax는 각 행(row)에 대해** 적용합니다. "질의 $i$ 가 모든 키 $j$ 에 나눠주는 확률"이므로 행 합이 1이어야 합니다. 열 합이 1이라고 착각하면 구현이 조용히 틀립니다.

<!--slide-->
## 왜 $\sqrt{d_k}$ 로 나누는가 — 분산이 전부다

$q,k$ 의 각 성분이 서로 독립이고 평균 0, 분산 1이라고 가정합니다.

$$q\cdot k=\sum_{l=1}^{d_k} q_l k_l \;\Rightarrow\; \mathbb{E}[q\cdot k]=0,\qquad \mathrm{Var}(q\cdot k)=d_k$$

표준편차는 $\sqrt{d_k}$ 입니다. $d_k=64$ 면 점수들이 표준편차 8로 흩어집니다. softmax에 표준편차 8짜리 logit을 넣으면 최댓값 하나가 압도해 **거의 one-hot**이 됩니다.

문제는 그 다음입니다. softmax의 야코비안은 $\mathrm{diag}(p)-pp^\top$ 이므로, $p$ 가 one-hot에 가까워지면 $p_i(1-p_i)\to 0$. **기울기가 사라져** 학습이 멈춥니다. 파라미터가 나빠서가 아니라, 함수가 포화돼서입니다.

$$\frac{\partial p_i}{\partial z_i}=p_i(1-p_i)\quad\xrightarrow{\;p_i\to1\;}\quad 0$$

$\sqrt{d_k}$ 로 나누면 분산이 1로 돌아와 logit이 적당히 퍼진 영역에 머물고, 야코비안이 살아 있습니다.

> **실무 감각** — "스케일을 빼면 큰 모델이 발산한다"는 것은 논문의 주장이 아니라 재현되는 현상입니다. bf16으로 학습할 때 logit이 커지면 softmax에서 정밀도까지 잃습니다. 스케일은 안전장치이기도 합니다.

<!--slide-->
## Mask — 미래를 가리는 두 가지 방법

**causal mask (인과 마스크)** — 디코더가 위치 $i$ 에서 $i$ 이후를 보면 안 됩니다. 학습 시에는 정답 문장 전체가 입력되므로, 막지 않으면 "다음 토큰을 훔쳐보는" 누설이 생깁니다.

$$M_{ij}=\begin{cases}0 & j\le i\\ -\infty & j>i\end{cases}\qquad S \leftarrow S + M$$

softmax 전에 더하면 $e^{-\infty}=0$ 이 되어 가중치가 정확히 0이 됩니다. **softmax 뒤에 0을 곱하는 것과 다릅니다.** 뒤에서 곱하면 행 합이 1이 아니게 됩니다.

**padding mask** — 배치 안에서 길이가 다른 문장을 채운 `<pad>` 토큰을 무시합니다. 실제 토큰 수가 다른 만큼 손실과 attention 양쪽에서 일관되게 빼야 합니다.

| 구조 | self-attention | cross-attention |
|---|---|---|
| 인코더 | 양방향(mask 없음) | — |
| 디코더 | causal mask | 인코더 전체를 K,V로 (mask 없음) |

> **구현 팁** — `-inf` 를 그대로 쓰면 float16에서 `nan` 이 날 수 있습니다. 보통 `-1e9` 같은 큰 음수를 씁니다. 마스크를 곱하는 위치(softmax 전/후)와 dtype을 항상 함께 확인하세요.

<!--slide-->
## Multi-head — 하나의 시선으로는 부족하다

한 번의 attention은 **하나의 유사도 척도**만 만듭니다. 언어에는 여러 관계가 동시에 있습니다: 주어-동사, 대명사-지시체, 인접 토큰, 구두점. 이것을 한 분포에 섞으면 서로를 희석시킵니다.

$$\mathrm{head}_i=\mathrm{Attention}(XW_i^Q,\;XW_i^K,\;XW_i^V)$$
$$\mathrm{MHA}(X)=\mathrm{Concat}(\mathrm{head}_1,\dots,\mathrm{head}_h)\,W^O$$

- $W_i^Q, W_i^K \in \mathbb{R}^{d\times d_k}$, $d_k=d/h$
- $W^O \in \mathbb{R}^{h d_v \times d}$

헤드마다 부분공간을 나눠 보므로 **파라미터와 연산은 단일 헤드와 거의 같습니다**. 공짜로 여러 관점을 얻는 셈입니다.

연구자들은 헤드마다 역할이 다르다는 것을 관찰했습니다. 문법적 의존을 따라가는 헤드, 앞 토큰만 보는 헤드, 특정 토큰(예: 마침표)에 반응하는 헤드, induction head(반복 패턴 완성) 등입니다. 일부 헤드는 잘라도 성능이 거의 안 변합니다(head pruning).

> **생각해 볼 것** — 왜 $d_k = d/h$ 인가? 헤드를 늘리면서 $d_k$ 를 고정하면 연산이 $h$ 배가 됩니다. 총폭을 유지하는 것이 설계의 기본 가정입니다.

<!--slide-->
## 위치 정보 — attention은 순서를 모른다

토큰을 임의로 섞어도 attention의 출력은 같은 방식으로 섞일 뿐입니다(permutation equivariant). "개가 사람을 물었다"와 "사람이 개를 물었다"가 같은 표현이 됩니다.

**정현파 위치 인코딩** (원논문):

$$PE_{(pos,\,2i)}=\sin\!\left(\frac{pos}{10000^{2i/d}}\right),\qquad PE_{(pos,\,2i+1)}=\cos\!\left(\frac{pos}{10000^{2i/d}}\right)$$

주파수가 기하급수적으로 늘어나서, 상대 위치 $k$ 만큼 이동하는 것이 **고정된 선형 변환**으로 표현됩니다. 학습 파라미터가 늘지 않고 길이 외삽도 어느 정도 됩니다.

**요즘의 선택지**

- **학습형 PE**: 위치마다 벡터를 학습. 학습 길이를 넘으면 약합니다.
- **RoPE**: $q,k$ 를 위치에 따라 회전시켜 내적에 상대 위치만 남깁니다. 긴 문맥 LLM의 표준.
- **ALiBi**: 거리에 비례한 페널티를 attention 점수에 더합니다. 구현이 매우 단순.

> **핵심** — 위치를 "더하는" 방식(절대 PE)과 "회전시키는" 방식(RoPE)은 목적이 다릅니다. 전자는 절대 위치를, 후자는 상대 거리를 표현합니다.

<!--slide-->
## 블록 전체 — 잔차·정규화·FFN

attention만으로는 깊은 네트워크가 서지 않습니다. 실제 블록은 다음 순서입니다(pre-LN 기준).

```
x = x + MHA(LN(x))        # 토큰 간 정보 교환
x = x + FFN(LN(x))        # 토큰별 비선형 변환
```

- **FFN**: $d \to 4d \to d$, GELU. 위치별로 독립 적용. 파라미터의 대부분이 여기 있습니다.
- **Residual**: 항등 경로를 만들어 기울기를 실어 나릅니다.
- **LayerNorm**: 시퀀스 길이에 무관하게 특징 축으로 정규화. BatchNorm은 배치·길이에 의존해 부적합합니다.

**비용 구조** (길이 $n$, 차원 $d$)

| 연산 | 시간 | 메모리 |
|---|---|---|
| self-attention | $O(n^2 d)$ | $O(n^2)$ per head |
| FFN | $O(n d^2)$ | $O(nd)$ |
| KV cache (생성) | 스텝당 $O(nd)$ | $O(n \cdot L \cdot d)$ |

$n$ 이 커지면 attention이, $d$ 가 커지면 FFN이 지배합니다. FlashAttention은 attention 행렬을 HBM에 통째로 쓰지 않고 타일 단위로 계산해 **IO를 줄이는** 기법이고, 수학적으로는 같은 값을 냅니다. GQA/MQA는 KV cache를 헤드끼리 공유해 추론 메모리를 줄입니다.

> **점검** — "attention이 $O(n^2)$ 이라 긴 문맥이 비싸다"는 말은 절반만 맞습니다. 학습은 $n^2$ 이지만, 생성 시에는 KV cache 덕분에 스텝당 비용이 선형입니다. 대신 메모리가 선형으로 쌓입니다.

<!--slide-->
## softmax의 역전파 — 야코비안에서 출발

$p=\mathrm{softmax}(z)$, 손실 $L$, $g=\partial L/\partial p$ 라고 둡니다.

$$\frac{\partial p_i}{\partial z_j}=p_i(\delta_{ij}-p_j)$$

연쇄법칙으로 합치면 유명한 형태가 나옵니다.

$$\frac{\partial L}{\partial z_i}=\sum_j g_j\,p_i(\delta_{ij}-p_j)=p_i\Big(g_i-\sum_j p_j g_j\Big)$$
$$\boxed{\;\frac{\partial L}{\partial z}=p\odot\big(g-(g\cdot p)\mathbf{1}\big)\;}$$

해석: **"내 확률 × (내가 받은 기울기 − 평균 기울기)"**. 평균보다 더 받은 쪽은 확률을 올리고, 덜 받은 쪽은 내립니다.

**attention으로 확장** — $S=QK^\top/\sqrt{d_k}$, $A=\mathrm{softmax}(S)$, $O=AV$, $G=\partial L/\partial O$.

$$\frac{\partial L}{\partial V}=A^\top G,\qquad \frac{\partial L}{\partial A}=G\,V^\top$$
$$\frac{\partial L}{\partial S}=A\odot\Big(\frac{\partial L}{\partial A}-\big(\mathrm{rowsum}(\tfrac{\partial L}{\partial A}\odot A)\big)\mathbf{1}^\top\Big)$$
$$\frac{\partial L}{\partial Q}=\frac{1}{\sqrt{d_k}}\frac{\partial L}{\partial S}K,\qquad \frac{\partial L}{\partial K}=\frac{1}{\sqrt{d_k}}\Big(\frac{\partial L}{\partial S}\Big)^\top Q$$

> **직관** — $\partial L/\partial V = A^\top G$ 는 "많이 참조된 토큰일수록 더 큰 학습 신호를 받는다"는 뜻입니다. attention 가중치 자체도 학습됩니다(어디를 볼지가 학습 대상).

<!--slide-->
## 학습 안정화와 최근 지형

attention은 강력하지만 잘 다뤄야 합니다.

- **warmup**: 초반에는 작은 학습률로. 초기 attention 분포가 아직 무의미한데 큰 업데이트가 들어가면 붕괴합니다.
- **gradient clipping**: 보통 norm 1.0. attention logit 폭주를 막습니다.
- **bf16 + master weights**: softmax와 LayerNorm은 정밀도에 민감합니다.
- **dropout**: attention 가중치에도 겁니다. 과적합 방지 + 헤드 다양성.

**연구 지형**

| 방향 | 아이디어 | 대표 |
|---|---|---|
| 희소·국소 | 가까운 토큰만 본다 | sliding window, Longformer |
| 선형 attention | 커널 근사로 $O(n)$ | Performer, Linear Transformer |
| 상태공간 | 순환으로 되돌아가되 병렬 학습 | Mamba, SSM |
| 하드웨어 | 메모리 IO 최적화 | FlashAttention |
| 해석 | 헤드별 역할 | induction head, attention rollout |

> **경계** — attention map을 곧 "모델의 설명"으로 읽는 것은 위험합니다. 가중치가 크다고 인과적 중요성이 큰 것은 아닙니다. 해석은 개입 실험(ablation)과 함께 해야 합니다.

다음 단원 후보: **최적화 심화(AdamW·스케줄)** → **LLM 아키텍처(MoE·GQA)** → **정렬(RLHF·GRPO)**.

<!--slide-->
## 코드로 확인하기

아래 코드는 이 단원의 수식을 그대로 옮긴 것입니다. 노트북에서 실행하며 **모양(shape)** 을 출력해 보세요. 버그의 대부분은 모양에서 나옵니다.

```python title="attention_torch.py — 최소 구현"
import math, torch, torch.nn as nn, torch.nn.functional as F

class SelfAttention(nn.Module):
    def __init__(self, d_model=64, n_heads=4, causal=False):
        super().__init__()
        assert d_model % n_heads == 0
        self.h, self.dk = n_heads, d_model // n_heads
        self.qkv = nn.Linear(d_model, 3 * d_model)
        self.out = nn.Linear(d_model, d_model)
        self.causal = causal

    def forward(self, x):                 # x: (B, N, D)
        B, N, D = x.shape
        q, k, v = self.qkv(x).chunk(3, dim=-1)
        # (B, N, D) -> (B, h, N, dk)
        q, k, v = [t.view(B, N, self.h, self.dk).transpose(1, 2) for t in (q, k, v)]

        scores = q @ k.transpose(-2, -1) / math.sqrt(self.dk)   # (B,h,N,N)
        if self.causal:
            mask = torch.triu(torch.ones(N, N, device=x.device), diagonal=1).bool()
            scores = scores.masked_fill(mask, float("-inf"))
        attn = F.softmax(scores, dim=-1)                        # 행마다 합 1
        out = attn @ v                                          # (B,h,N,dk)
        out = out.transpose(1, 2).reshape(B, N, D)
        return self.out(out), attn

x = torch.randn(2, 5, 64)
y, a = SelfAttention(causal=True)(x)
print(y.shape, a.shape, a.sum(-1))   # (2,5,64) (2,4,5,5) 각 행 합 1
```

```python title="grad_check.py — softmax 역전파 검증"
import torch

def softmax(z):
    e = torch.exp(z - z.max(dim=-1, keepdim=True).values)
    return e / e.sum(dim=-1, keepdim=True)

z = torch.randn(3, requires_grad=True)
p = softmax(z)
g = torch.randn_like(p)                 # ∂L/∂p (임의)
(p * g).sum().backward()

# 손으로 유도한 공식: p ⊙ (g − (g·p)1)
manual = p.detach() * (g - (g * p.detach()).sum(dim=-1, keepdim=True))
print((z.grad - manual).abs().max().item())   # ~1e-7 이면 정답
```

```cpp title="attention_eigen.cpp — C++로 같은 연산"
#include <Eigen/Dense>
#include <cmath>
#include <iostream>

// Q: (n x dk), K: (n x dk), V: (n x dv)  →  O: (n x dv), A: (n x n)
void attention(const Eigen::MatrixXf& Q, const Eigen::MatrixXf& K,
               const Eigen::MatrixXf& V, Eigen::MatrixXf& O, Eigen::MatrixXf& A) {
    const float scale = 1.0f / std::sqrt(static_cast<float>(Q.cols()));
    Eigen::MatrixXf S = (Q * K.transpose()) * scale;      // n x n
    A.resize(S.rows(), S.cols());
    for (int i = 0; i < S.rows(); ++i) {
        float m = S.row(i).maxCoeff();
        Eigen::ArrayXf e = (S.row(i).array() - m).exp();  // 수치 안정: 최댓값 빼기
        A.row(i) = e / e.sum();
    }
    O = A * V;
}
```

> **실습 과제** — ① `causal=True` 에서 `a[0,0,0,1]` 이 정확히 0인지 확인. ② `d_model` 을 512로 키우고 스케일을 빼면 logit 표준편차가 어떻게 변하는지 출력. ③ 이 코드에 padding mask를 추가해 보기.
