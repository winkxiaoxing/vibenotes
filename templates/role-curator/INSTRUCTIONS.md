面向训练数据负责人、标注团队与模型评测研究者。语料审核岗位的阶段述职。把 FineWeb 论文、附表和公开代码逐项核对，用五个边界算例解释暂缓采用阈值的原因。

示例据公开论文编写，每页脚注给出出处和表号，完整引文在讲者备注内。文献中的实验结果、按原表计算的差值和结构示意须分别注明。写入自己的材料时，请同步替换来源、题目、读数、图注及备注。确认模型版本、评测集、解码条件、指标方向和分母后再作比较。

## 述职汇报

开头写明任职期间与岗位。围绕个人行动、交付物、结果、未完成的工作和所需协作组织证据。文献作者的实验、本人复核和团队协作分开标注。样例依据公开论文的复核工作编制，未经实测的部分只列核验条件。

## 样例依据

按表 2、3 和公开实现复核。五个比例是阈值边界测试。八项评测各取三条曲线末次同一检查点，原始文件摘要见 docs/release/fineweb.json。

- [FineWeb · Penedo et al. (2024)](https://arxiv.org/pdf/2406.17557)　§4，图 10–11，附录表 2–3
- [DataTrove v0.6.0 · Hugging Face (v0.6.0)](https://raw.githubusercontent.com/huggingface/datatrove/v0.6.0/src/datatrove/pipeline/filters/fineweb_quality_filter.py)　第 12–17、30–45 行，默认参数与拒绝条件。该版本不能代替原实验日志。
- [FineWeb 作图数据 · HuggingFaceFW (2024)](https://huggingface.co/spaces/HuggingFaceFW/blogpost-fineweb-v1/tree/main/assets/data/plots/edu_ablations)　八项 acc_norm，末次检查点
